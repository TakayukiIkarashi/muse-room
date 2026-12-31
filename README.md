# Muse Room

**使うには、Muse の Space（TypeScript）が必要です。** くわしくは「[動く環境](#動く環境)」を見てください。

<p align="center"><b>Muse の中に、小さな3Dの部屋を。</b></p>

<p align="center">
<a href="docs/img/hero-room.webp"><img src="docs/img/hero-room.webp" alt="Muse Room の昼の部屋。Jolly と子犬と猫がいる" width="100%"></a>
</p>

<table>
<tr>
<td width="50%" valign="top">
<a href="docs/img/room-all.webp"><img src="docs/img/room-all.webp" alt="3階建ての部屋の全体。各階の家具が見える" width="100%"></a><br>
<b>3階建ての部屋</b><br>Muse のキャラクター Jolly が、子犬と猫と暮らしています。
</td>
<td width="50%" valign="top">
<a href="docs/img/room-panel.webp"><img src="docs/img/room-panel.webp" alt="操作の枠を出した部屋の画面。上に時計、右下に階や場所を選ぶボタンがある" width="100%"></a><br>
<b>操作</b><br>ドラッグで回転、ホイールやピンチで拡大。階や場所、時刻を選んで眺められます。
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/img/room-evening.webp"><img src="docs/img/room-evening.webp" alt="夕方の部屋。部屋全体が夕日の色で、Jolly がソファで本を読んでいる" width="100%"></a><br>
<b>夕方</b><br>窓の外と部屋の明かりは、見ている人の端末の時刻に合わせて変わります。
</td>
<td width="50%" valign="top">
<a href="docs/img/room-night.webp"><img src="docs/img/room-night.webp" alt="夜の部屋。窓の外に月が出て、ランプがついている" width="100%"></a><br>
<b>夜</b><br>窓の外に月が出て、ランプがつきます。
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/img/life-dog.webp"><img src="docs/img/life-dog.webp" alt="子犬と遊ぶ Jolly。そばに猫がいる" width="100%"></a><br>
<b>子犬と遊ぶ</b>
</td>
<td width="50%" valign="top">
<a href="docs/img/life-cook.webp"><img src="docs/img/life-cook.webp" alt="台所で料理をする Jolly" width="100%"></a><br>
<b>料理</b>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="docs/img/life-read.webp"><img src="docs/img/life-read.webp" alt="ソファに座って本を読む Jolly" width="100%"></a><br>
<b>本を読む</b>
</td>
<td width="50%" valign="top">
<a href="docs/img/together-room-work.webp"><img src="docs/img/together-room-work.webp" alt="作業中の Muse Room。Jolly が机に向かい、上に作業中の表示がある" width="100%"></a><br>
<b>作業中</b><br>作業の合図が届くと、机に向かって仕事を始めます。
</td>
</tr>
</table>

<sub>画像は、Muse の代わりの部品を使って手元で動かした画面です。Jolly の権利は Meta にあり、MIT の対象外です。画像を押すと大きく見られます。`docs/img/` は説明用で、Space の組み立てには要りません。</sub>

## これは何か

Muse のキャラクターが子犬・猫と暮らす、小さな 3D の部屋です。Muse が作業中かどうかに反応します（`task_start` / `task_end`。`server/src/actions.ts`）。

画面の言葉は日本語だけです。

この Space には持ち主の確認がありません。開ける人はだれでも作業の合図を出せるので、非公開のまま使ってください。

## 単独でも、2つ一緒でも使えます

- **単独で使う**：Muse Room だけで使えます。[Muse OS](../../../muse-os) は要りません。
- **一緒に使う**：2つが直接つながるわけではありません。Muse が両方に「作業の始め・終わり」を知らせると、両方の部屋の住人が一緒に動きます。Muse には、次の文をそのまま使って頼めます。

  > 作業を始めるときに Muse OS と Muse Room の両方の task_start を、終わったら両方の task_end を、同じ id で呼んでください。45 分をこえる作業では、同じ id で両方の task_start を送り直してください。

- Muse OS の部屋が動くのは、壁紙が「Museの部屋」（はじめの設定）のときだけです。Muse OS のチャットで返答している間に自動で動くのは、Muse OS の部屋だけです。

## 動く環境

- Muse の Space（TypeScript）を作れるアカウントと、WebGL 2 が使えるブラウザが要ります（3D の部屋の表示に使います）。プログラムは Muse の中で動くので、PC の種類や、PC の中のファイル・設定には頼りません。
- Muse が無い PC だけでは動きません。依存の `@hatch/space-sdk` は Muse の中にだけあり、このリポジトリには同梱していないため、手元の PC だけでは組み立てもできません。
- 本物の Muse での組み立てと動作は、この公開版ではまだ確かめていません（代わりの部品で画面を確認しただけです）。

## 入れ方

このリポジトリの URL か ZIP を Muse に渡し、下の手順を頼みます。置き場所は Muse の中の `~/workspace/ts-spaces/<slug>/` です。ビルドと配置は Muse の Space 用の手順で行います。`bun run build` だけでは Space に反映されません。

1. Muse で、新しい非公開の TypeScript Space を作ります（名前は Muse Room、slug は muse-room）。
2. このリポジトリの `client/`・`server/`・`drizzle/`・`bunfig.toml`・`tsconfig.base.json` を、新しい Space の源の場所へ置きます。雛形の仮のファイルは、同じ名前のものだけ置き換えます。
3. `space.json` は雛形の結び付きの欄を残し、`name`・`slug`・`runtime`（typescript）・`entry`（client/dist/index.html）・`platformVersion`（33 か、今のプラットフォームが対応する版）を合わせます。
4. `package.json` は雛形の依存を残し、足りないものだけを足します。版は固定のままにし、雛形の行は消しません。`@hatch/space-sdk` は雛形のものを使い、公開の npm の同じ名前のものを入れません。`@hatch/space-sdk` の場所は Muse の版で違います（`/opt/hatch/…` や `/opt/muse/…`）。雛形の行をそのまま使い、このリポジトリの `package.json` の行で置き換えないでください。
5. 依存を入れ、空のデータベースに `drizzle/` の移行を当てて、ビルドします（プラットフォームの手順で）。

Muse に『作業の始めに Muse Room の task_start を、終わりに同じ id で task_end を呼ぶ。45 分をこえる作業では同じ id で task_start を送り直す』と頼んでおきます。頼まないと、部屋は作業に反応しません。[Muse OS](../../../muse-os) と両方入れている場合の頼み方は、「[単独でも、2つ一緒でも使えます](#単独でも2つ一緒でも使えます)」を見てください。

## 外への通信

画面は、この Space のサーバー（作業の合図の読み取り）とだけ通信します。外部のサイトや CDN は使いません。

## 非公式

Muse の名前と、部屋の住人 Jolly のキャラクターの権利は Meta にあり、このリポジトリの MIT の対象外です。このリポジトリは非公式で、Meta とは関係がなく、承認も受けていません。部品の許諾は [NOTICE.md](NOTICE.md)、このリポジトリの許諾は [LICENSE](LICENSE) にあります。

## English

An unofficial miniature 3D room for Muse that reacts to whether Muse is working on a task. It requires a Muse TypeScript Space: `@hatch/space-sdk` exists only inside Muse and is not included. The UI is in Japanese only. It talks only to its own Space server. It has no owner check: anyone who can open the Space can send task signals, so keep it private. The name Muse and the Jolly character belong to Meta and are not covered by this repository's MIT License. This repository is unofficial and not affiliated with or endorsed by Meta. MIT License.

Muse Room works on its own and does not need [Muse OS](../../../muse-os). To use both, ask Muse to call task_start on both Muse OS and Muse Room when it starts a task and task_end on both when it finishes, with the same id, and to re-send task_start to both with the same id on tasks longer than 45 minutes. The two do not connect to each other directly. Only the Muse OS room reacts automatically while the Muse OS chat is replying. The Muse OS room is shown only while its wallpaper is set to the room (the default).

You need an account that can create Muse TypeScript Spaces, and a browser with WebGL 2 (for the 3D room). The code runs inside Muse, so it does not depend on your kind of PC or on files or settings on it. It does not run on a PC without Muse. Building and running this public version on real Muse has not been verified yet (only the screens were checked, with stand-in parts).
