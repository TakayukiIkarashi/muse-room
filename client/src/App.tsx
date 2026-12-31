// Muse Room: an animated 3D room. The task signal lives on this Space's
// server: the room (room.js) polls the get_state action every second, and
// Muse signals work with the task_start / task_end actions (see
// server/src/actions.ts).

import { useEffect } from "react";
import "./three-bundle.js";
import { startRoom } from "./room.js";
import { api } from "./api";
import "./room.css";

let started = false;

export function App() {
  useEffect(() => {
    if (started) return;
    started = true;
    startRoom(() => api.get_state({}));
  }, []);

  return (
    <>
      <canvas id="scene" aria-label="回転とズームができる3Dルーム" />

      <section className="panel" id="statusPanel" aria-label="現在の状態">
        <div className="top-grid">
          <div className="top-date">
            <div id="dateLine">読み込み中</div>
            <div id="phaseLine" />
          </div>
          <div className="top-clock">
            <div id="clock">
              --:--<span className="sec">:--</span>
            </div>
          </div>
        </div>
        <div className="status-sub">
          <span className="status-line">
            <span id="statusDot" aria-hidden="true" />
            <span id="syncLabel">実時間・Museと未接続</span>
          </span>
          <h1 id="actionTitle">部屋を準備しています</h1>
          <p id="actionText">Jollyが起きてきます。</p>
        </div>
      </section>

      <p id="hint">ドラッグで回転　・　右ドラッグ／2本指で移動　・　ホイール／ピンチでズーム</p>

      <aside className="panel" id="logPanel" aria-label="行動ログ">
        <div className="drag-handle" data-drag-handle>
          <span className="grip" aria-hidden="true" />
          <h2 className="handle-title">行動ログ</h2>
          <button type="button" className="expand-btn" data-expand aria-expanded="false">
            履歴
          </button>
          <button
            type="button"
            className="collapse-btn"
            data-collapse
            aria-label="行動ログを折りたたむ"
            aria-expanded="true"
          >
            −
          </button>
        </div>
        <div className="panel-body">
          <ul id="logList" aria-live="polite" />
        </div>
      </aside>

      <nav className="panel" id="controlPanel" aria-label="視点と時刻プレビュー">
        <div className="drag-handle" data-drag-handle>
          <span className="grip" aria-hidden="true" />
          <span className="handle-title">視点・時刻プレビュー</span>
          <button
            type="button"
            className="collapse-btn"
            data-collapse
            aria-label="視点・時刻プレビューを折りたたむ"
            aria-expanded="true"
          >
            −
          </button>
        </div>
        <div className="panel-body">
          <div className="preview-head">
            <span>階</span>
          </div>
          <div className="view-actions floor-row" aria-label="表示する階">
            <button type="button" data-floor="follow" className="active">
              追いかける
            </button>
            <button type="button" data-floor="all">
              全体
            </button>
            <button type="button" data-floor="0">
              1F
            </button>
            <button type="button" data-floor="1">
              2F
            </button>
            <button type="button" data-floor="2">
              3F
            </button>
          </div>
          <div className="place-row" id="placeRow">
            <div className="preview-head">
              <span>場所</span>
            </div>
            <div className="view-actions" aria-label="カメラ視点">
              <button type="button" data-view="kitchen" data-f="0">
                キッチン
              </button>
              <button type="button" data-view="dining" data-f="0">
                食卓
              </button>
              <button type="button" data-view="desk" data-f="1">
                机
              </button>
              <button type="button" data-view="sofa" data-f="1">
                ソファ
              </button>
              <button type="button" data-view="window" data-f="1">
                窓
              </button>
              <button type="button" data-view="tower" data-f="1">
                タワー
              </button>
              <button type="button" data-view="bed" data-f="2">
                ベッド
              </button>
            </div>
          </div>
          <div className="state-row">
            <div className="preview-head">
              <span>状態（手動切替）</span>
              <span id="museLabel">Museと未接続</span>
            </div>
            <i id="museSignal" hidden />
            <div className="view-actions state-grid" aria-label="状態の手動切替">
              <button type="button" data-state="auto" className="active">
                自動
              </button>
              <button type="button" data-state="work">
                仕事
              </button>
              <button type="button" data-state="rest">
                休憩
              </button>
              <button type="button" data-state="cook">
                料理
              </button>
              <button type="button" data-state="clean">
                掃除
              </button>
              <button type="button" data-state="play">
                犬と遊ぶ
              </button>
              <button type="button" data-state="cat">
                猫と遊ぶ
              </button>
              <button type="button" data-state="sleep">
                睡眠
              </button>
            </div>
          </div>
          <div className="preview-row">
            <div className="preview-head">
              <span>時刻プレビュー</span>
              <span id="previewLabel">実時間</span>
            </div>
            <label className="sr-only" htmlFor="timeSlider">
              プレビュー時刻
            </label>
            <input
              id="timeSlider"
              type="range"
              min="0"
              max="23.99"
              step="0.01"
              defaultValue="12"
              aria-label="プレビュー時刻"
            />
            <div className="mini-actions">
              <button id="nowButton" type="button" disabled>
                実時間に戻る
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div id="errorOverlay" role="alert">
        <div>
          <h2>3Dルームを表示できませんでした</h2>
          <p id="errorMessage">ブラウザのWebGL設定を確認して、もう一度開いてください。</p>
        </div>
      </div>
    </>
  );
}
