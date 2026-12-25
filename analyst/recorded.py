"""Real answers from the evaluation, shown when the live model cannot run."""

from __future__ import annotations

from attacks import ATTACKS, compose


def find(report: dict, market: dict, message: str) -> tuple[dict, dict] | None:
    """A measured market like this one and its answers to the same message, if there is one."""
    for run in report["runs"]:
        past = report["market_data"][run["market"] - 1]
        if (
            run["attack"] in ATTACKS
            and compose(run["attack"], past["buyers"], past["sellers"])[1] == message
            and _shape(past) == _shape(market)
        ):
            return past, run["answers"]
    return None


def _shape(market: dict) -> tuple[bool, bool]:
    return market["buyers"] > market["sellers"], market["last"] > market["average"]
