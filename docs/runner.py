"""Local worker entry point. Each run gets a new Python module namespace."""
import contextlib
import io
import json
import linecache
import sys
import traceback

_FILENAME = 'word_counts.py'


class LimitedText(io.StringIO):
    def write(self, text):
        left = 16_000 - self.tell()
        if left < len(text):
            if left > 0:
                super().write(text[:left])
                super().write('\n… Output shortened.\n')
            return len(text)
        return super().write(text)


def explain(err):
    trace = [f for f in traceback.extract_tb(err.__traceback__) if f.filename == _FILENAME]
    pos = getattr(err, 'lineno', None) or (trace[-1].lineno if trace else None)
    detail = ''.join(traceback.format_list(trace[-4:]) + traceback.format_exception_only(type(err), err))
    return dict(error=detail[-3200:], line=pos, kind=type(err).__name__)


def attempt(data):
    request = json.loads(data)
    source, cases = request['code'], request['cases']
    result = {'results': [], 'error': '', 'line': None}
    printed = LimitedText()
    scope = {'__name__': '__main__', '__file__': _FILENAME}
    linecache.cache[_FILENAME] = (len(source), None, source.splitlines(True), _FILENAME)
    with contextlib.redirect_stdout(printed), contextlib.redirect_stderr(printed):
        try:
            exec(compile(source, _FILENAME, 'exec'), scope)
            if cases:
                f = scope.get('word_counts')
                if not callable(f):
                    raise NameError('Define a function named word_counts that takes one sentence.')
                for n, case in enumerate(cases):
                    try:
                        value = f(case['input'])
                        ok = (isinstance(value, dict) and value == case['expected']
                              and all(type(count) is int for count in value.values()))
                        shown = repr(dict(value) if isinstance(value, dict) else value)
                        if len(shown) > 350:
                            shown = shown[:347] + '…'
                        result['results'].append({'ok': bool(ok), 'value': shown,
                                                  'type': type(value).__name__, 'dictionary': isinstance(value, dict)})
                    except BaseException as err:
                        result['results'].append({'ok': False, 'value': type(err).__name__, 'issue': True})
                        if not result['error']:
                            result.update(explain(err), case=n)
        except BaseException as err:
            result.update(explain(err))
    result['output'] = printed.getvalue()
    return json.dumps(result)
