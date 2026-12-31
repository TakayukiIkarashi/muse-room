# NOTICE

Muse の名前と、部屋の住人 Jolly のキャラクターの権利は Meta にあり、このリポジトリの MIT の対象外です。このリポジトリは非公式で、Meta とは関係がなく、承認も受けていません。

`client/build.mjs`・`client/index.html`・`client/src/main.tsx`・`client/src/api.ts`・`client/src/theme.css`・`tsconfig*.json`・`bunfig.toml` などは、Muse の Space の雛形をもとにしています。雛形に由来する部分の権利はその持ち主にあり、このリポジトリの MIT の対象外です。

## 使っている部品

このリポジトリに部品そのものが入っているのは、three.js の束（`client/src/three-bundle.js`）だけです。ほかの部品は組み立てのときに入れ、画面とサーバーの束ねた中に含まれます。それらの許諾の全文は、入れた部品のフォルダ（node_modules）にあります。Drizzle ORM だけは部品のフォルダに全文が無いため、https://github.com/drizzle-team/drizzle-orm の LICENSE を見てください。

| 部品 | 版 | 許諾 | 著作権の表示 |
| --- | --- | --- | --- |
| three.js（addons を含む） | r186 | MIT | Copyright 2010-2026 Three.js Authors |
| React / React DOM | 19.2.5 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates |
| scheduler | 0.27.0 | MIT | Copyright (c) Meta Platforms, Inc. and affiliates |
| TanStack Query | 5.100.10 | MIT | Copyright (c) 2021-present Tanner Linsley |
| Drizzle ORM | 0.45.2 | Apache-2.0 | Drizzle Team |
| Zod | 4.4.3 | MIT | Copyright (c) 2025 Colin McDonnell |
| Tailwind CSS | 4.1.13 | MIT | Copyright (c) Tailwind Labs, Inc. |
| tailwindcss-safe-area | 1.3.0 | MIT | Copyright (c) 2021 mvllow |

## three.js の許諾（MIT License、全文）

```
MIT License

Copyright (c) 2010-2026 Three.js Authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
