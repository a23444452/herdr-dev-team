# herdr-dev-team

[English](README.md) | 繁體中文

[Herdr](https://herdr.dev) 的開發團隊面板：把你用角色啟動的 coding agent（lead、reviewer、worker、scout，或任何你取的角色名稱）列在同一個清單裡，顯示它所在的 space 和狀態。點一下就跳過去；按右鍵可以把它收回背景。

![herdr-dev-team](preview.png)

- **側欄區塊**（`compact`）：依 space 分組，每個 space 一行小標題（名稱與人數），底下每個 agent 一行（狀態點、角色、狀態）。點「Dev team」標題可以整個收合，點某個 space 那一行則只收合那個 space；收合時會顯示有幾個在等你回應或正在工作。區塊高度會隨列數自動調整。
- **浮動面板**：在命令面板搜尋「Dev team」打開。同樣依 space 分組，收合的 space 也一樣；每個 agent 一行，顯示終端機位址、名稱和狀態，並有 Go／Park／Open tab 按鈕。
- 任一列按**右鍵**，可以選 Go（或 Open tab）和 Park。
- 已經有 pane 的終端機會直接切過去；在背景的會先開成分頁。

要把 agent 收起來，請用 **Park**，不要按分頁的關閉鍵：在 Herdr 裡關掉分頁，會連同裡面的終端機一起結束。

適合搭配 [herdr-agent-tokens](https://github.com/a23444452/herdr-agent-tokens) 使用：在 Herdr 裡用一個區塊顯示 Grok、Kimi 和 Antigravity 的 token 用量（今天、7 天、30 天）。

## agent 怎麼取得角色

面板會列出帶有 `dev-role=<角色>` 標籤、仍在執行的終端機。用 `bin/herdr-dev` 啟動 agent，它就會自己貼上標籤：

```sh
herdr-dev lead claude
herdr-dev reviewer codex --no-daemon
herdr-dev designer some-other-cli --flag
```

`herdr-dev` 會讀取 `HC_TERMINAL_ID`（Herdr 在每個終端機裡都會設定），執行 `hc label <這個終端機> dev-role=<角色>`，再用 `exec` 換成你的程式，參數原樣傳遞，並在程式的環境變數加上 `HERDR_DEV_ROLE=<角色>`。標籤屬於終端機，所以每次都用這種方式啟動，agent 重開後就會回到清單上。找不到 `hc` 或 `hc` 執行失敗時，只會印一行警告，程式照常啟動。角色名稱是 1–32 個字元，可用 `a-z`、`0-9`、`-`、`_`，必須以字母開頭；`lead`、`reviewer`、`worker`、`scout` 排在最前面，其他角色依字母順序排在後面。

agent 自己的規範檔可以用 `HERDR_DEV_ROLE` 判斷，只在以團隊角色啟動時套用團隊規則，例如寫在 `~/.claude/CLAUDE.md` 或 `~/.codex/AGENTS.md`：

```md
如果環境變數 HERDR_DEV_ROLE 有值，你就是開發團隊的這個角色：
開工前讀 ~/.config/herdr-dev-team/TEAM.md 並照它做。沒有值就忽略這一節。
```

Codex 要加 `--no-daemon` 啟動。它預設透過共用的背景 server 執行指令，那裡的環境沒有 `HERDR_DEV_ROLE`，也沒有 `HC_TERMINAL_ID`，agent 就不知道自己的角色和所在的終端機。

已經在執行的終端機：`hc label <終端機> dev-role=<角色>`（位址用 `hc ls` 查）。要從清單拿掉：`hc label <終端機> dev-role=`。

### 快速啟動

替你常用的 agent 各取一個 shell 別名，用角色啟動只要打一個字。zsh 加在 `~/.zshrc`（bash 加在 `~/.bashrc`）：

```sh
# herdr-dev-team: start agents with a dev-role label
alias claude-lead='herdr-dev lead claude'
alias codex-reviewer='herdr-dev reviewer codex --no-daemon'
alias kimi-worker='herdr-dev worker ~/.kimi-code/bin/kimi'
alias grok-scout='herdr-dev scout grok'
alias agy-analyst='herdr-dev analyst agy'   # Antigravity CLI (Gemini)
```

之後在任何 space 的終端機分頁裡打 `claude-lead` 就好，後面可以接參數，例如 `claude-lead --resume`。別名和角色可以照你自己的團隊命名；不在 `PATH` 裡的 CLI 要寫完整路徑。已經開著的終端機要先執行一次 `source ~/.zshrc`。

## 安裝

在這個 repo 的 clone 裡執行：

1. 安裝 mod。已經有同名的 `dev-team` 時不要覆蓋：

   ```sh
   dest=~/.config/herdr-app/mods/dev-team
   if [ -e "$dest" ] || [ -L "$dest" ]; then
     echo "$dest exists; not installed" >&2
   else
     cp -R mods/dev-team "$dest" && herdr-app check "$dest"
   fi
   ```

2. 把啟動腳本放進 `PATH`（需要 Python 3.9 以上）：

   ```sh
   mkdir -p ~/.local/bin
   link=~/.local/bin/herdr-dev
   if [ -e "$link" ] || [ -L "$link" ]; then
     echo "$link exists; not linked" >&2
   else
     ln -s "$PWD/bin/herdr-dev" "$link"
   fi
   command -v herdr-dev || echo "add ~/.local/bin to your PATH" >&2
   ```

3. （選用）側欄區塊：在你自己的版面（`layouts/<名稱>.json`；Herdr 內建版面是唯讀的，要先 clone 一份）的某個 column 裡加入，例如放在 spaces 清單下方：

   ```json
   { "id": "dev-team", "type": "block", "content": { "mod": "dev-team", "props": { "compact": true } } }
   ```

   mod 會用 `layout.resize` 調整這個區塊的高度。如果你用了別的 `id`，請在 `props` 裡用 `"block"` 傳入同一個 id。

不會新增任何快捷鍵；請從命令面板打開浮動面板，或在 `keys.json` 綁定 `mod.open:dev-team`。

## 會碰到什麼

- mod 只讀取 Herdr 自己的終端機、pane 和 space 清單，只執行 Herdr 指令：`pane.focus`、`terminal.keep {place: "tab"}`、`terminal.park` 和 `layout.resize`。收合狀態存在 shared 值 `dev-team.folded` 和 `dev-team.space-folds`。不連網、不執行程式、不讀檔案。
- `herdr-dev` 只對自己的終端機執行 `hc label`，接著啟動你的程式，並設定 `HERDR_DEV_ROLE`。只用 Python 標準函式庫，不連網。

## 移除

從版面拿掉側欄區塊，刪除 `~/.config/herdr-app/mods/dev-team/` 和 `~/.local/bin/herdr-dev` 這個連結。標籤留著也沒關係，沒有面板時它們不會有任何作用。

## 測試

```sh
python3 -m unittest discover -s tests
herdr-app check mods/dev-team
```

## 授權

[MIT](LICENSE)。
