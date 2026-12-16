# Helper for scripts/verify.mjs: runs a list of code jobs with the same harness the app uses.
import sys, json, os

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "lib"))
from harness import run_user_code  # noqa: E402

jobs = json.loads(sys.stdin.read())
results = []
for j in jobs:
    r = run_user_code(
        j["code"],
        json.dumps(j.get("inputs", [])),
        json.dumps(j.get("asserts", [])),
        json.dumps(j.get("files", {})),
    )
    results.append(json.loads(r))
sys.stdout.write(json.dumps(results))
