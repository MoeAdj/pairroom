# Pairroom

[**Try the live interview**](https://pairroom-python-f73k.daintydot512.chatgpt.site)

Pairroom is a Python mock interview you can practice in a browser. Talk through a word-counting problem with Maya, write code and run it against six test cases. Add your own edge cases and review a recap when you finish.

## Try it

1. Press **Run code** to see what the starter program prints.
2. Write a function that turns `"Hi, hi there!"` into `{"hi": 2, "there": 1}`.
3. Press **Run tests** to compare your return values with the expected output.
4. Choose **Add case** and try `...?!`. A sentence without words should produce `{}`.
5. Use **Finish interview** to review your time, hints and score.

The current version has one challenge. Maya uses scripted questions and hints tied to the conversation and test results. The speaker button uses your browser's speech synthesis when available.

## Run locally

From the repository root, use Python 3.9 or later.

```sh
python3 start.py
```

Open [localhost](http://127.0.0.1:8765/) if a tab does not appear. Stop the server with Control+C. All runtime assets are bundled. No API key, third-party Python packages or build step is required.

## How the editor works

| Part | Responsibility |
| --- | --- |
| [Interface](docs/index.html) and [styles](docs/room.css) | The interview prompt, CodeMirror editor, chat, timer and output panels |
| [Session logic](docs/room.js) | Manages inputs, test cases, feedback, hints, local drafts and a six-second execution limit |
| [Web worker](docs/worker.js) | Loads Pyodide on a background thread and forwards execution requests |
| [Python runner](docs/runner.py) | Evaluates the script, captures output and compares function results to expected dictionaries |
| [Local launcher](start.py) | Serves the same static files as the live site |

Practice code runs in the browser. The app saves drafts and conversation data in local storage on the current device. Only run code you trust. The worker keeps the interface responsive during execution.

## Tests

Run the developer tests from the repository root.

```sh
python3 -m unittest discover -s tests -v
```

The tests cover grading, exceptions, isolation of variables between attempts, output limits, asset availability and the local HTTP handler.

## Hosting

The site uses relative paths so it can run under a GitHub Pages project URL. In **Settings → Pages**, select **Deploy from a branch**, choose **main** and **/docs**, then save. Updates to that folder publish on the next successful Pages build.

## Credits

The initial prototype was built with ChatGPT. The following libraries and fonts are bundled with their license notices.

| Component | License and notice |
| --- | --- |
| CodeMirror 5.65.19 and editor add-ons | [MIT](docs/vendor/cm/LICENSE) |
| Pyodide 0.27.7 | [MPL 2.0](docs/vendor/py/MPL-2.0.txt) and [source notice](docs/vendor/py/NOTICE.txt) |
| CPython 3.12.7 | [Python license](docs/vendor/py/Python-LICENSE.txt) |
| Geist and JetBrains Mono | [Geist OFL](docs/vendor/fonts/geist-LICENSE.txt) and [JetBrains Mono OFL](docs/vendor/fonts/jetbrains-mono-LICENSE.txt) |
