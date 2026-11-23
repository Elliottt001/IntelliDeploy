# Font sources

Retrieved on 2026-11-11.

## Alibaba PuHuiTi 3.0

The `AlibabaPuHuiTi-3-*.ttf` files were downloaded from Alibaba's official
font CDN:

- <https://fonts.alibabagroup.com/#/font>
- `https://fonts.alibabadesign.com/AlibabaPuHuiTi-3/<font-name>/<font-name>.ttf`

Alibaba describes Alibaba PuHuiTi as permanently free for commercial use.
Refer to the official font site for its current terms.

## Google Fonts families

These variable TTF files were downloaded from the official Google Fonts
repository and are licensed under the SIL Open Font License 1.1 in
`OFL-1.1.txt`:

- Inter: <https://github.com/google/fonts/tree/main/ofl/inter>
  - Copyright 2020 The Inter Project Authors (<https://github.com/rsms/inter>)
- Geist: <https://github.com/google/fonts/tree/main/ofl/geist>
  - Copyright 2024 The Geist Project Authors (<https://github.com/vercel/geist-font.git>)
- Ibarra Real Nova: <https://github.com/google/fonts/tree/main/ofl/ibarrarealnova>
  - Copyright 2007 The Ibarra Real Nova Project Authors (<https://github.com/googlefonts/ibarrareal>)
- Pixelify Sans: <https://github.com/google/fonts/tree/main/ofl/pixelifysans>
  - Copyright 2021 The Pixelify Sans Project Authors (<https://github.com/eifetx/Pixelify-Sans>)
- Instrument Sans: <https://github.com/google/fonts/tree/main/ofl/instrumentsans>
  - Copyright 2022 The Instrument Sans Project Authors (<https://github.com/Instrument/instrument-sans>)

## PingFang SC

`PingFangUI.ttc` is copied from the current macOS installation at:

`/System/Library/PrivateFrameworks/FontServices.framework/Versions/A/Resources/Reserved/PingFangUI.ttc`

The TTC includes PingFang SC Regular, Ultralight, Thin, Light, Medium, and
Semibold faces, together with other Apple UI font faces. PingFang is Apple
font software and is governed by the applicable Apple software license.
Do not redistribute it separately unless the project has the necessary
rights. On Apple platforms, prefer the system `PingFang SC` family instead
of bundling this file.

## Mobile runtime and release gate

The login/shared startup set keeps W3 plus Alibaba PuHuiTi 3.0 Light,
Regular, Regular L3, SemiBold and Bold. The two workspace routes load their
Mibo-specific 2.0 Medium face on demand. Thin has no runtime family consumer;
its existing source file remains tracked. These are load groups, not evidence
that unchecked font assets are absent from a produced package.

The existing 2.0 Medium font identifies Alibaba (China) and Alibaba Design /
Hanyi Fonts. W3 identifies Zojitype and Cai Weijun. The repository has no
separate embedding/redistribution grant for these exact files. Retain the
existing unmodified faces for local parity work; block distribution pending
review of the original applicable rights. Do not bundle the local Apple TTC,
or assume commercial use automatically authorizes modification or sublicensing.
No subsets or font binaries were generated, added, or edited. The unchanged
faces and platform fallback retain access to the original character coverage;
rare ideographs, emoji and fallback baselines still need native review.
