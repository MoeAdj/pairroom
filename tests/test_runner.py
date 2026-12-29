"""Check the same grading code the browser loads into its Python worker.

Only run fixed examples you trust here. Unlike the in-browser editor, this
test suite runs directly on your computer.
"""

import json
import unittest

from docs.runner import attempt


def run_example(source, *cases):
    payload = {"code": source, "cases": list(cases)}
    return json.loads(attempt(json.dumps(payload)))


class RunnerTests(unittest.TestCase):
    def test_run_mode_captures_printed_output(self):
        report = run_example("print('Hello from Pairroom')")
        self.assertEqual(report["output"], "Hello from Pairroom\n")
        self.assertEqual(report["results"], [])
        self.assertEqual(report["error"], "")

    def test_counts_must_match_but_key_order_can_change(self):
        source = "def word_counts(sentence):\n    return {'there': 1, 'hi': 2}"
        first = {"input": "Hi, hi there!", "expected": {"hi": 2, "there": 1}}
        second = {"input": "", "expected": {}}
        report = run_example(source, first, second)
        self.assertEqual([row["ok"] for row in report["results"]], [True, False])

    def test_printing_a_dictionary_is_not_returning_it(self):
        source = "def word_counts(sentence):\n    print({})"
        report = run_example(source, {"input": "", "expected": {}})
        row = report["results"][0]
        self.assertFalse(row["ok"])
        self.assertEqual(row["type"], "NoneType")

    def test_boolean_and_float_counts_fail(self):
        for value in ("True", "1.0"):
            with self.subTest(value=value):
                source = "def word_counts(sentence):\n    return {'hi': " + value + "}"
                report = run_example(source, {"input": "hi", "expected": {"hi": 1}})
                self.assertFalse(report["results"][0]["ok"])

    def test_missing_function_has_actionable_feedback(self):
        report = run_example("pass", {"input": "", "expected": {}})
        self.assertEqual(report["kind"], "NameError")
        self.assertIn("word_counts", report["error"])

    def test_syntax_error_points_to_the_editor_line(self):
        report = run_example("def word_counts(sentence):\n    return )")
        self.assertEqual(report["line"], 2)
        self.assertEqual(report["kind"], "SyntaxError")
        self.assertIn("word_counts.py", report["error"])

    def test_one_error_does_not_hide_the_next_result(self):
        source = "def word_counts(sentence):\n    return {sentence[0]: 1}"
        report = run_example(source, {"input": "", "expected": {}},
                             {"input": "a", "expected": {"a": 1}})
        self.assertEqual(report["case"], 0)
        self.assertEqual(report["kind"], "IndexError")
        self.assertTrue(report["results"][1]["ok"])

    def test_each_run_has_its_own_variables(self):
        run_example("my_first_run = 10")
        report = run_example("print(my_first_run)")
        self.assertEqual(report["kind"], "NameError")

    def test_long_output_is_shortened(self):
        report = run_example("print('a' * 30000)")
        self.assertLess(len(report["output"]), 16100)
        self.assertIn("Output shortened", report["output"])


if __name__ == "__main__":
    unittest.main()
