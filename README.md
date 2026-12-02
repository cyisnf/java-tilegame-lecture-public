# アーケードゲームへの誘い（講義資料）

計算機科学基礎演習 第4期の講義資料を、[Quarto](https://quarto.org/) のWebサイトとして管理するリポジトリです。

## プレビュー

Quartoをインストールしたうえで、リポジトリの直下で次のコマンドを実行します。

```bash
quarto preview
```

## ファイル構成

| パス | 内容 |
|:-----|:-----|
| `index.qmd` | ホーム |
| `overview.qmd` | 1章 タイルゲームの概要 |
| `map.qmd` | 2章 二次元マップの作成 |
| `keyboard.qmd` | 3章 キーボードイベント処理 |
| `animation.qmd` | 4章 アニメーションを加える（5〜8章の概要） |
| `dance.qmd` | 5章 織姫のダンス |
| `trophy.qmd` | 6章 トロフィーの回転 |
| `smooth-move.qmd` | 7章 スムーズな移動 |
| `time-limit.qmd` | 8章 制限時間の表示 |
| `assignment.qmd` | 9章 課題と提出 |
| `reference.qmd` | 10章 参考資料 |
| `_variables.yml` | 日程とリンク先 |
| `code/` | 配布するサンプルプログラムと画像 |
| `assets/` | スタイル、デモ、説明用の画像 |
| `source/pukiwiki_t4.txt` | 移行元の講義資料 |
| `docs/project-notes.md` | 決定事項、検証結果、残作業の整理メモ |

## 公開前に行うこと

1. `_variables.yml` の `#link-not-set` を、実際のURLに置き換えます。
2. 日程とLETUSのURLが、該当年度のものであることを確認します。
3. サンプルの画像とプログラムをWebで公開してよいか確認します。

## 公開について

現在は非公開です。GitHub Pagesの公開設定は行っていません。

GitHub Freeでは、PrivateリポジトリからGitHub Pagesを公開できません。公開する場合は、次のいずれかが必要です。

- リポジトリをPublicに変更する
- GitHub Pro以上のプランに変更する
- レンダリング結果だけを別のPublicリポジトリへ配置する
