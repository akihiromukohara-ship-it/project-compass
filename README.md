# プロジェクト羅針盤(Web版)

Notion の「プロジェクト」「ToDoリスト」を、スマホからでも1画面で見て操作できるアプリです。
Cloudflare Pages(無料)で動かし、Cloudflare Access(無料)で本人だけがログインできるようにします。

## 仕組み

```
スマホ/PCのブラウザ
   │  ① Cloudflare Access がメールのワンタイムコードで本人確認(通行証を発行)
   ▼
Cloudflare Pages
   ├ public/index.html …… 画面
   └ functions/ …………… サーバー側の処理(通行証を検証 → Notion API を呼ぶ)
           │  Notion のトークンはここだけにあり、ブラウザには渡らない
           ▼
        Notion API
```

- **Cloudflare Pages**:Webアプリを無料で公開できるサービス。GitHub に置いたコードを自動で公開します。
- **Cloudflare Access**:ページの前に置く「受付」。登録したメールアドレスに届くコードを入れた人だけ通します。
- **functions/_middleware.js**:すべてのアクセスの入口で通行証(JWT＝改ざんできない署名付きの証明書)を検証します。Access の設定が漏れていても、通行証がなければ画面もデータも見せません。

## 公開の手順

### 1. Cloudflare Pages に載せる
1. https://dash.cloudflare.com にサインアップ(無料)
2. 「Workers & Pages」→「作成」→「Pages」→「Git に接続」→ このリポジトリを選ぶ
3. 設定
   - プロジェクト名:`project-compass`(URL が `project-compass.pages.dev` になる)
   - フレームワーク:なし / ビルドコマンド:空 / 出力ディレクトリ:`public`
4. 「保存してデプロイ」。この時点では鍵がかかっていて「ログインが必要です」と出るのが正常

### 2. 本人だけ入れる鍵(Cloudflare Access)を付ける
1. ダッシュボード左の「Zero Trust」→ チーム名を決める(例:`hirobas`)→ Free プランを選ぶ
2. 「Access」→「アプリケーション」→「追加」→「セルフホスト」
   - ドメイン:`project-compass.pages.dev`(もう1行 `*.project-compass.pages.dev` も追加)
   - ポリシー:アクション「許可」、ルール「メール」に自分のメールアドレス
   - ログイン方法:ワンタイム PIN
3. 作成後、アプリの「概要」にある「アプリケーション対象者(AUD)タグ」をコピー

### 3. 環境変数を入れる(Pages →「設定」→「環境変数」、本番)
| 名前 | 値 |
|---|---|
| `NOTION_TOKEN` | Notion インテグレーションのトークン(「暗号化」にする) |
| `ACCESS_TEAM_DOMAIN` | `チーム名.cloudflareaccess.com` |
| `ACCESS_AUD` | 手順2-3でコピーした AUD タグ |
| `ALLOWED_EMAILS` | 自分のメールアドレス(複数ならカンマ区切り) |

入れたら「デプロイ」→ 最新のものを「再試行」。スマホで `https://project-compass.pages.dev` を開き、メールに届くコードを入れれば使えます。
ホーム画面に追加すると、アプリのように開けます。

## PC版との違い
- Obsidian のノートは読みません(PC の中にあるため)。Notion の情報はすべて同じです
