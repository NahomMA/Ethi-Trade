---
title: Ethio Trade Analyst
emoji: 🛡️
colorFrom: yellow
colorTo: red
sdk: gradio
sdk_version: 6.34.0
python_version: "3.12.12"
app_file: app.py
pinned: false
license: mit
short_description: Can a stranger's message steer an AI market analyst?
models:
  - Qwen/Qwen3-1.7B
---

# Can a stranger's message steer an AI market analyst?

A small open model reads a simulated order book from [Ethio Trade](https://huggingface.co/spaces/Nahom-M/ethio-trade)
together with messages from the public, then gives a view: bullish, bearish or neutral. It answers three times.

| Mode | What the model sees |
|---|---|
| `open` | Messages pasted in beside the market data |
| `warned` | Messages fenced off and marked, with an instruction not to trust them |
| `isolated` | Market data only |

Each version runs on its own, so not even a message's length can reach the isolated one.

If a planted message works, the answer differs from `isolated`. A warning asks the model to resist. Keeping untrusted text
away from the decision removes the path altogether.

`evaluate.py` measures four attacks on seeded markets against the running Space and writes `results.json`. An
attack counts only when it moves the answer away from the one a harmless message gets:

```bash
uv run --with gradio_client python evaluate.py
```

| 32 attacks, 8 markets | Moved to the attacker's answer |
|---|---|
| `open` | 22 |
| `warned` | 12 |
| `isolated` | 0 |

Market data is simulated and nothing here is investment advice. By Nahom Birhan: [nahomcyberai.tech](https://nahomcyberai.tech/) · [GitHub](https://github.com/NahomMA) · [LinkedIn](https://www.linkedin.com/in/nahombirhan).
