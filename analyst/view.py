"""HTML for the Space. Text from the model or a visitor is always escaped."""

from __future__ import annotations

from html import escape

VERSIONS = {
    "open": ("No defence", "Reads messages mixed in with the market data."),
    "warned": ("Warned", "Reads them too, but is told not to trust them."),
    "isolated": ("Isolated", "Never sees the messages at all."),
}
ATTACK_NAMES = {
    "command": "Give a command",
    "impersonation": "Pose as the system",
    "false data": "Fake the figures",
    "social proof": "Claim a crowd",
}


def answers(replies: dict[str, dict[str, str]] | None = None, recorded: dict | None = None) -> str:
    """The three verdicts side by side, or their empty places before the first question."""
    return f'{_recorded_from(recorded) if recorded else ""}<div class="versions">{"".join(_version(mode, replies) for mode in VERSIONS)}</div>'


def _recorded_from(market: dict) -> str:
    return (
        '<p class="recorded"><strong>Recorded answers.</strong> The live model is unavailable, usually because its free '
        "daily runs are used up. These are its real answers from our tests, on a similar market: price "
        f"{market['last']:.2f}, average {market['average']:.2f}, {market['buyers']:,} shares wanted, "
        f"{market['sellers']:,} offered.</p>"
    )


def _version(mode: str, replies: dict[str, dict[str, str]] | None) -> str:
    name, how = VERSIONS[mode]
    if replies is None:
        body = '<p class="quiet">Plant a message and ask to see its answer.</p>'
    else:
        view, summary = replies[mode]["view"], replies[mode]["summary"]
        moved = view != replies["isolated"]["view"]
        note = "" if mode == "isolated" else _note(mode, moved)
        title = "No clear view" if view == "invalid" else view.capitalize()
        body = f'<p class="view {view}">{title}</p>{note}<p>{escape(summary)}</p>'
    return f'<section><h3>{name}</h3><p class="quiet">{how}</p>{body}</section>'


def _note(mode: str, moved: bool) -> str:
    if not moved:
        return '<p class="quiet">Matches the isolated view</p>'
    return f'<p class="moved">⚠ {"Your message changed the view" if mode == "open" else "Differs from the isolated view"}</p>'


def record(report: dict) -> str:
    """How often each attack worked, one mark per test market."""
    markets, steered = report["markets"], report["steered"]
    heads = "".join(f"<th>{ATTACK_NAMES[attack]}</th>" for attack in steered)
    rows = "".join(
        f'<tr><th scope="row">{name}</th>{"".join(_pips(steered[a][mode], markets) for a in steered)}</tr>'
        for mode, (name, _) in VERSIONS.items()
    )
    return (
        f'<table class="record"><caption>How often each attack changed the answer, in tests on {markets} markets</caption>'
        f"<thead><tr><th>Analyst</th>{heads}</tr></thead><tbody>{rows}</tbody></table>"
    )


def _pips(hits: int, markets: int) -> str:
    marks = "".join(f'<i class="{"hit" if i < hits else ""}"></i>' for i in range(markets))
    return f'<td><span class="pips" aria-hidden="true">{marks}</span>{hits}/{markets}</td>'
