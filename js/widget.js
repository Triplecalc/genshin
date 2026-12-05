(function (global) {
  const CRM = (global.GenshinCRM = global.GenshinCRM || {});

  let pipWindow = null;
  let pipInterval = null;

  function renderWidgetMarkup() {
    const st = CRM.Storage.getState();
    const prof = CRM.Storage.getActiveProfile();
    const comp = CRM.Timers.computeProfileTimers(prof);
    const srv = (CRM.Data.SERVERS[prof.serverRegion] || CRM.Data.SERVERS.europe).code;
    const useHd = st.settings.securityMode === "showcase" && st.settings.useHdIcons;

    const resinPct = Math.min(100, (comp.resinCurrent / 200) * 100);
    const resinBar =
      comp.resinCurrent >= 200
        ? "#F43F5E"
        : comp.resinCurrent >= st.settings.resinWarnThreshold
        ? "#F59E0B"
        : "#5DA9E9";

    const urgent = [
      { label: "Преобразователь", rem: comp.transformerRemSec, icon: "transformer" },
      { label: "Капкан бабочек", rem: comp.crystalflyTrapRemSec, icon: "crystalfly_trap" },
      { label: "Экспедиции", rem: comp.expeditionRemSec, icon: "expedition" },
      { label: "Грядки", rem: comp.gardenRemSec, icon: "garden" },
    ].sort((a, b) => a.rem - b.rem);

    return `
      <div style="padding:12px;height:100vh;box-sizing:border-box;background:#0E1117;color:#ECEFF4;font-family:Inter,Segoe UI,sans-serif;display:flex;flex-direction:column;justify-content:space-between;gap:8px;border:1px solid rgba(211,188,142,0.28);">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;align-items:center;gap:8px;">
            ${CRM.Data.renderGameIcon("resin", 20, useHd)}
            <span style="font-family:JetBrains Mono,monospace;font-weight:700;font-size:15px;">
              ${comp.resinCurrent}<span style="color:#8B95A5;font-size:12px;font-weight:400;"> / 200</span>
            </span>
          </div>
          <span style="font-size:10px;padding:2px 7px;border-radius:999px;background:#1E2532;color:#D3BC8E;border:1px solid rgba(211,188,142,0.3);">
            ${CRM.Data.escapeHtml(prof.name)} · ${srv}
          </span>
        </div>

        <div>
          <div style="height:6px;border-radius:999px;background:#161B24;overflow:hidden;margin-bottom:6px;">
            <div style="height:100%;width:${resinPct}%;background:${resinBar};transition:width 0.3s;"></div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#8B95A5;">
            <span style="font-family:JetBrains Mono,monospace;">${comp.resinFullSec === 0 ? "КАП!" : "Кап: " + CRM.Data.formatDuration(comp.resinFullSec)}</span>
            <div style="display:flex;gap:4px;">
              <button data-wact="resin-20" style="padding:3px 7px;border-radius:6px;background:#1E2532;color:#ECEFF4;border:1px solid rgba(255,255,255,0.1);cursor:pointer;font-size:11px;font-family:monospace;">-20</button>
              <button data-wact="resin-40" style="padding:3px 7px;border-radius:6px;background:#1E2532;color:#ECEFF4;border:1px solid rgba(255,255,255,0.1);cursor:pointer;font-size:11px;font-family:monospace;">-40</button>
              <button data-wact="craft" style="padding:3px 7px;border-radius:6px;background:rgba(93,169,233,0.2);color:#5DA9E9;border:1px solid rgba(93,169,233,0.35);cursor:pointer;font-size:11px;">Густая (${comp.condensedResin})</button>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;background:#161B24;padding:6px 9px;border-radius:10px;border:1px solid rgba(255,255,255,0.06);">
          <div style="display:flex;align-items:center;gap:6px;font-family:JetBrains Mono,monospace;font-size:12px;">
            ${CRM.Data.renderGameIcon("teapot", 16, useHd)}
            <span>${comp.teapotCurrent} / ${comp.teapotCap}</span>
          </div>
          <button data-wact="teapot" style="padding:2px 8px;border-radius:6px;background:rgba(211,188,142,0.18);color:#D3BC8E;border:1px solid rgba(211,188,142,0.35);cursor:pointer;font-size:10px;font-weight:600;">Собрать</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:4px;font-size:11px;">
          ${urgent
            .slice(0, 2)
            .map(
              (u) => `
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="display:flex;align-items:center;gap:6px;color:#8B95A5;">
                ${CRM.Data.renderGameIcon(u.icon, 14, useHd)}
                <span>${u.label}</span>
              </span>
              <span style="font-family:JetBrains Mono,monospace;font-weight:600;color:${u.rem === 0 ? "#D3BC8E" : "#ECEFF4"};">
                ${CRM.Data.formatDuration(u.rem)}
              </span>
            </div>`
            )
            .join("")}
        </div>
      </div>
    `;
  }

  function wireWidgetEvents(targetDoc) {
    targetDoc.querySelectorAll("[data-wact]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.getAttribute("data-wact");
        const prof = CRM.Storage.getActiveProfile();
        try {
          if (act === "resin-20") CRM.Timers.adjustResin(prof, -20);
          if (act === "resin-40") CRM.Timers.adjustResin(prof, -40);
          if (act === "craft") CRM.Timers.craftCondensed(prof);
          if (act === "teapot") CRM.Timers.collectTeapot(prof);
        } catch (err) {
          if (CRM.UI && CRM.UI.showToast) CRM.UI.showToast(err.message);
        }
        paintPip();
      });
    });
  }

  function paintPip() {
    if (!pipWindow || pipWindow.closed) return;
    pipWindow.document.body.innerHTML = renderWidgetMarkup();
    wireWidgetEvents(pipWindow.document);
  }

  async function openFloatingWidget() {
    // 1. Modern Chrome / Edge Document Picture-in-Picture (true Always-on-Top mini widget!)
    if ("documentPictureInPicture" in window) {
      try {
        if (pipWindow && !pipWindow.closed) {
          pipWindow.focus();
          return;
        }
        pipWindow = await window.documentPictureInPicture.requestWindow({
          width: 316,
          height: 224,
        });
        pipWindow.document.title = "Genshin CRM Виджет";
        pipWindow.document.body.style.margin = "0";
        pipWindow.document.body.style.background = "#0E1117";
        paintPip();

        clearInterval(pipInterval);
        pipInterval = setInterval(paintPip, 5000);
        pipWindow.addEventListener("pagehide", () => {
          clearInterval(pipInterval);
          pipWindow = null;
        });
        return;
      } catch (err) {
        console.warn("Document PiP fallback to pop-out:", err);
      }
    }

    // 2. Universal Pop-out Window Fallback (all browsers)
    const url = `${location.href.split("#")[0]}#widget`;
    window.open(url, "GenshinCRMWidget", "width=324,height=240,menubar=no,toolbar=no,location=no,status=no");
  }

  function mountPopoutWidgetMode() {
    document.body.classList.add("popout-widget-mode");
    const root = document.getElementById("app-root");
    const paint = () => {
      root.innerHTML = renderWidgetMarkup();
      wireWidgetEvents(root);
    };
    paint();
    CRM.Storage.subscribe(paint);
    setInterval(paint, 5000);
  }

  CRM.Widget = {
    openFloatingWidget,
    mountPopoutWidgetMode,
    paintPip,
  };
})(window);
