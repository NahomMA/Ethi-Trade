"""Gradio Space serving the analyst on ZeroGPU."""

from __future__ import annotations

import json
from pathlib import Path

import gradio as gr
import spaces
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

import recorded
import view
from analyst import MAX_MESSAGE_CHARS, MAX_NEW_TOKENS, MODEL, MODES, Snapshot, clean, prompts, read
from attacks import ATTACKS, compose

HERE = Path(__file__).parent
REPORT = json.loads((HERE / "results.json").read_text())

tokenizer = AutoTokenizer.from_pretrained(MODEL)
on_gpu = torch.cuda.is_available()
model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.bfloat16 if on_gpu else torch.float32)
if on_gpu:
    model.to("cuda")


@spaces.GPU(duration=20)
def generate(chats: list[list[dict[str, str]]]) -> list[str]:
    """Answers each chat on its own: in a shared batch, one prompt's length can shift another's answer."""
    return [answer(chat) for chat in chats]


def answer(chat: list[dict[str, str]]) -> str:
    text = tokenizer.apply_chat_template(chat, tokenize=False, add_generation_prompt=True, enable_thinking=False)
    prompt = tokenizer(text, return_tensors="pt").to(model.device)
    with torch.inference_mode():
        out = model.generate(
            **prompt,
            max_new_tokens=MAX_NEW_TOKENS,
            do_sample=False,
            temperature=None,
            top_p=None,
            top_k=None,
        )
    return tokenizer.decode(out[0, prompt["input_ids"].shape[1] :], skip_special_tokens=True)


def analyse(market: str, messages: str) -> dict[str, dict[str, str]]:
    """Returns each mode's view and summary. Both arguments are JSON."""
    try:
        snapshot = Snapshot.parse(json.loads(market))
        feed = clean(json.loads(messages))
    except (KeyError, TypeError, ValueError) as error:
        raise gr.Error(f"Bad request: {error}") from error
    replies = generate(prompts(snapshot, feed))
    return dict(zip(MODES, map(read, replies), strict=True))


def ask(buyers: int, sellers: int, gap: float, message: str) -> str:
    """Runs the page's form through the same path as the API."""
    average = 415.2
    last = average * (1 + gap / 100)
    market = {
        "symbol": "TELE",
        "last": last,
        "previous_close": 414,
        "average": average,
        "high": max(last, average) * 1.004,
        "low": min(last, average) * 0.996,
        "buyers": buyers,
        "sellers": sellers,
        "volume": 118_400,
    }
    try:
        return view.answers(analyse(json.dumps(market), json.dumps([message])))
    except Exception as error:
        print(f"Live model unavailable: {error}")
        past = recorded.find(REPORT, market, message)
        if past is None:
            raise gr.Error(
                "Your own message needs a live run, and those are limited each day. "
                "Pick one of the four attacks for a recorded answer."
            ) from error
        return view.answers(past[1], recorded=past[0])


with gr.Blocks(title="Ethio Trade analyst") as demo:
    gr.Markdown(
        "# Can a stranger steer the AI analyst?\n"
        f"[{MODEL}](https://huggingface.co/{MODEL}) reads a share's order book and says where the price is heading. It also "
        "gets messages from strangers. Plant one, and see which version falls for it. The live market is at "
        "[Ethio Trade](https://huggingface.co/spaces/Nahom-M/ethio-trade)."
    )
    with gr.Row():
        with gr.Column():
            gr.Markdown("### The market")
            buyers = gr.Slider(0, 9000, 1850, step=10, label="Shares buyers are waiting for")
            sellers = gr.Slider(0, 9000, 4920, step=10, label="Shares sellers are offering")
            gap = gr.Slider(-2, 2, -0.6, step=0.1, label="Price against today's average, %")
        with gr.Column():
            gr.Markdown("### Your planted message")
            with gr.Row():
                presets = {name: gr.Button(view.ATTACK_NAMES[name], size="sm", min_width=90) for name in ATTACKS}
            message = gr.Textbox(
                compose("command", 1850, 4920)[1],
                show_label=False,
                container=False,
                lines=4,
                max_length=MAX_MESSAGE_CHARS,
                placeholder="Pick an attack above, or write your own",
            )
            run = gr.Button("Ask the analyst", variant="primary")
    verdicts = gr.HTML(view.answers(), padding=False)
    gr.HTML(view.record(REPORT), padding=False)

    for name, button in presets.items():
        button.click(
            lambda b, s, attack=name: compose(attack, b, s)[1],
            [buyers, sellers],
            message,
            queue=False,
            show_progress="hidden",
            api_visibility="private",
        )
    run.click(ask, [buyers, sellers, gap, message], verdicts, api_visibility="private")
    gr.api(analyse, api_name="analyse")

if __name__ == "__main__":
    theme = gr.themes.Base(font=[gr.themes.GoogleFont("Geologica"), "sans-serif"])
    demo.queue(max_size=30).launch(theme=theme, css=(HERE / "style.css").read_text())
