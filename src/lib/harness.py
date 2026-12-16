# Runs the learner's code safely and collects what it printed.
# The same file is used in the browser (Pyodide) and by scripts/verify.mjs (normal Python),
# so the checks behave the same in both places.
import sys, io, json, traceback


def run_user_code(code, inputs_json="[]", asserts_json="[]", files_json="{}"):
    inputs = json.loads(inputs_json)
    asserts = json.loads(asserts_json)
    files = json.loads(files_json)

    for name, content in files.items():
        with open(name, "w", encoding="utf-8") as f:
            f.write(content)

    out = io.StringIO()
    queue = [str(x) for x in inputs]

    def fake_input(prompt=""):
        # Pretend someone typed the next answer, and show it like a terminal would.
        out.write(str(prompt))
        value = queue.pop(0) if queue else ""
        out.write(value + "\n")
        return value

    # The app shows printed pandas tables as real tables. We keep a list of "segments"
    # (plain text or a table) next to the normal text output, which is what gets graded.
    segments = []
    real_print = print

    def table_print(*args, sep=" ", end="\n", file=None, flush=False):
        if file is not None and file is not sys.stdout:
            return real_print(*args, sep=sep, end=end, file=file, flush=flush)
        buf = io.StringIO()
        real_print(*args, sep=sep, end=end, file=buf)
        text = buf.getvalue()
        out.write(text)
        table = to_table(args[0]) if len(args) == 1 else None
        if table is not None:
            segments.append({"table": table})
        elif segments and "text" in segments[-1]:
            segments[-1]["text"] += text
        else:
            segments.append({"text": text})

    ns = {"__name__": "__main__", "input": fake_input, "print": table_print}
    old_out = sys.stdout
    sys.stdout = out
    error = None
    try:
        exec(compile(code, "<your code>", "exec"), ns)
    except SyntaxError as e:
        error = {"type": type(e).__name__, "message": str(e.msg), "line": e.lineno}
    except BaseException as e:  # also catches exit() and quit()
        line = None
        for frame in traceback.extract_tb(e.__traceback__):
            if frame.filename == "<your code>":
                line = frame.lineno
        error = {"type": type(e).__name__, "message": str(e), "line": line}
    finally:
        sys.stdout = old_out

    results = []
    if error is None:
        for a in asserts:
            sys.stdout = io.StringIO()
            try:
                ok = bool(eval(a, ns))
            except BaseException:
                ok = False
            finally:
                sys.stdout = old_out
            results.append(ok)

    has_table = any("table" in s for s in segments)
    return json.dumps(
        {"stdout": out.getvalue(), "error": error, "asserts": results, "segments": segments if has_table else None}
    )


def _cell(v):
    try:
        if v != v:  # NaN is the only value not equal to itself
            return "NaN"
    except Exception:
        pass
    if hasattr(v, "item"):  # numpy number -> plain Python number
        try:
            v = v.item()
        except Exception:
            pass
    if isinstance(v, float):
        # Show 2.0 as "2.0" (like pandas does), and cut long decimals.
        return str(round(v, 6))
    if isinstance(v, (int, str, bool)) or v is None:
        return v
    return str(v)


def to_table(obj, max_rows=60):
    # Turn a pandas DataFrame or Series into {columns, rows}; anything else -> None.
    kind = type(obj).__name__
    if kind not in ("DataFrame", "Series") or not type(obj).__module__.startswith("pandas"):
        return None
    try:
        if kind == "Series":
            obj = obj.to_frame(name="" if obj.name is None else obj.name)
        index_name = obj.index.name
        if isinstance(index_name, (list, tuple)):
            index_name = None
        cols = [str(index_name) if index_name is not None else ""] + [str(c) for c in obj.columns]
        rows = []
        for idx, row in zip(obj.index[:max_rows], obj.itertuples(index=False, name=None)):
            rows.append([str(idx)] + [_cell(v) for v in row])
        return {"columns": cols, "rows": rows, "total": int(len(obj)), "index": True}
    except Exception:
        return None
