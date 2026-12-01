/**
 * 台股含息趨勢觀察（公開雲端版 tw-stock-public）專用之「獨立」GAS 定時觸發器
 *
 * 【嚴格隔離說明】
 * 本腳本與個人本機「台股管家（GAS_雙核心版_V26.js）」完全獨立：
 * 不會存取任何 Google 試算表或個人帳務資料，僅透過 GitHub REST API
 * 觸發 SHIH-WITMAN/tw-stock-public 的 daily-update.yml（等同點擊 Run workflow）。
 *
 * 【首次設定步驟】
 * 1. 前往 https://script.google.com/ 建立全新空白專案（勿放入現有個人記帳專案）。
 * 2. 將本檔全部內容貼入 `程式碼.gs` 後儲存。
 * 3. 左側「專案設定（齒輪）」→ 最下方「指令碼屬性」→「新增指令碼屬性」：
 *    - 屬性名稱：GITHUB_PAT
 *    - 值：你的 GitHub Fine-grained Token（僅授權單一倉庫 tw-stock-public 的 Actions: Read and write）
 * 4. 回到編輯器上方選 `testTriggerNow` 按「執行」測試一次（授權對外連線後，看到 HTTP 204 即成功）。
 * 5. 左側「觸發條件（鬧鐘）」→「新增觸發條件」：
 *    - 選擇執行函式：triggerDailyUpdate
 *    - 時間驅動 → 每日計時器 → 下午 6 點至 7 點（18:00～19:00）
 */

const GITHUB_OWNER = 'SHIH-WITMAN';
const GITHUB_REPO = 'tw-stock-public';
const WORKFLOW_FILE = 'daily-update.yml';
const TARGET_REF = 'main';

/**
 * 平日定時觸發器：週一～週五執行，週六／週日自動略過；
 * 若逢台灣國定假日（盤後日期與線上相同），GitHub 端也會自動略過重複推送。
 */
function triggerDailyUpdate() {
  const taipeiDateStr = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd');
  const weekday = new Date(`${taipeiDateStr}T12:00:00Z`).getUTCDay(); // 0=日, 6=六
  if (weekday === 0 || weekday === 6) {
    Logger.log(`今天 (${taipeiDateStr}) 為週末休市，略過觸發。`);
    return;
  }
  _dispatchWorkflow({
    years: '5',
    mode: 'live',
    skip_if_same_date: 'true',
  });
}

/**
 * 手動測試專用：不受週末限制，立即觸發一次並允許同日重建。
 */
function testTriggerNow() {
  _dispatchWorkflow({
    years: '5',
    mode: 'live',
    skip_if_same_date: 'false',
  });
}

function _dispatchWorkflow(inputs) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_PAT');
  if (!token) {
    throw new Error('尚未設定指令碼屬性 GITHUB_PAT（請到左側「專案設定 → 指令碼屬性」新增）');
  }

  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`;
  const resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    payload: JSON.stringify({
      ref: TARGET_REF,
      inputs: inputs,
    }),
    muteHttpExceptions: true,
  });

  const code = resp.getResponseCode();
  const body = resp.getContentText();
  if (code !== 204) {
    throw new Error(`觸發 GitHub Actions 失敗（HTTP ${code}）：${body}`);
  }
  Logger.log(`✅ 已成功觸發 ${GITHUB_OWNER}/${GITHUB_REPO} (${WORKFLOW_FILE})，HTTP 204，inputs=${JSON.stringify(inputs)}`);
}
