"""The time-saved sum: a range, with its arithmetic in words. Plain Python so it can be tested on its own.

    best    = how many x (by hand - checking)
    careful = how many x (by hand - checking x 1.5) - how many x redo% x by hand
"""


def read(text):
    """A number from a text box (a comma works as a decimal point), or None."""
    try:
        x = float(str(text if text is not None else "").strip().replace(",", "."))
    except ValueError:
        return None
    return x if 0 <= x <= 100000 else None


def num(x):
    x = round(float(x), 2)
    return str(int(x)) if x == int(x) else str(x)


def cap(t):
    return t[:1].upper() + t[1:]


def time(minutes):
    m = int(round(minutes))
    if m < 90:
        return "%d minute%s" % (m, "" if m == 1 else "s")
    return "%s hours" % num(round(m / 60.0, 1))


def saved(n, hand, ai, redo):
    """{low, high (minutes a week), answer, maths}."""
    if None in (n, hand, ai):
        return {"low": None, "high": None, "answer": "Fill in the three numbers.", "maths": ""}
    high = n * (hand - ai)
    low = n * (hand - ai * 1.5) - n * redo / 100.0 * hand
    maths = "At best: %s × (%s − %s) = %s minutes\nCareful: %s × (%s − %s) − %s × %d%% × %s = %s minutes" % (
        num(n), num(hand), num(ai), num(round(high, 1)), num(n), num(hand), num(ai * 1.5), num(n), redo, num(hand), num(round(low, 1)))
    if high <= 0:
        answer = "No time saved: checking takes as long as doing it by hand."
    elif low <= 0:
        answer = "Between nothing and %s a week." % time(high)
    elif time(low) == time(high):
        answer = "About %s a week." % time(high)
    else:
        a, b = time(low), time(high)
        answer = "About %s to %s a week." % (a.split(" ")[0] if a.split(" ")[1] == b.split(" ")[1] else a, b)
    return {"low": low, "high": high, "answer": answer, "maths": maths}
