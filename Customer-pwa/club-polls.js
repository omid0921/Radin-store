(() => {
  "use strict";
  const apiBase = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\\/+$/, "");
  const token = () => window.RadinCustomerAuth?.getToken?.() || "";
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
  const modalId = "radinClubPollsModal";

  async function request(path, options = {}) {
    const headers = { "Content-Type":"application/json", ...(options.headers || {}) };
    if (token()) headers.Authorization = "Bearer " + token();
    const response = await fetch(apiBase + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "دریافت اطلاعات نظرسنجی انجام نشد.");
    return data;
  }

  function close() { document.getElementById(modalId)?.remove(); }

  async function renderPolls() {
    const host = document.querySelector("#" + modalId + " .radin-club-polls-content");
    if (!host) return;
    host.innerHTML = '<p class="radin-club-polls-state">در حال دریافت نظرسنجی‌های فعال…</p>';
    try {
      const result = await request("/customer/club/polls");
      const items = Array.isArray(result.items) ? result.items : [];
      if (!items.length) {
        host.innerHTML = '<div class="radin-club-polls-empty"><strong>فعلاً نظرسنجی فعالی نداریم.</strong><p>به‌محض انتشار نظرسنجی تازه، همین‌جا می‌توانی رأی بدهی و نتیجه را ببینی.</p></div>';
        return;
      }
      const votes = await Promise.all(items.map(async poll => {
        if (!token()) return null;
        try { return await request("/customer/club/polls/" + encodeURIComponent(poll.id) + "/my-vote"); }
        catch { return null; }
      }));
      host.innerHTML = items.map((poll, index) => {
        const mine = votes[index]?.vote;
        const results = Array.isArray(poll.options) ? poll.options : [];
        const options = results.map((item, optionIndex) => {
          const label = typeof item === "string" ? item : item.label;
          return '<label class="radin-club-poll-option"><input type="radio" name="radin-poll-' + escapeHtml(poll.id) + '" value="' + optionIndex + '"' + (mine?.optionIndex === optionIndex ? " checked" : "") + (mine ? " disabled" : "") + '><span>' + escapeHtml(label) + '</span></label>';
        }).join("");
        const resultRows = results.map(item => {
          const label = typeof item === "string" ? item : item.label;
          const percent = Number(item.percent || 0);
          const count = Number(item.votes || 0);
          return '<div class="radin-club-poll-result"><div><span>' + escapeHtml(label) + '</span><b>' + percent.toLocaleString("fa-IR") + '٪</b></div><i><span style="width:' + Math.max(0, Math.min(100, percent)) + '%"></span></i><small>' + count.toLocaleString("fa-IR") + ' رأی</small></div>';
        }).join("");
        return '<article class="radin-club-poll-card" data-poll-id="' + escapeHtml(poll.id) + '"><header><div><small>RADIN CLUB · نظرسنجی</small><h3>' + escapeHtml(poll.title) + '</h3></div><b>' + Number(poll.totalVotes || 0).toLocaleString("fa-IR") + ' رأی</b></header>' +
          (poll.description ? '<p>' + escapeHtml(poll.description) + '</p>' : "") +
          (mine ? '<div class="radin-club-poll-results">' + resultRows + '</div><p class="radin-club-poll-note">رأی تو ثبت شده است؛ ممنون از مشارکتت.</p>' :
            '<div class="radin-club-poll-options">' + options + '</div>' +
            (token() ? '<button type="button" class="radin-club-poll-submit" data-poll-submit="' + escapeHtml(poll.id) + '">ثبت رأی من</button>' : '<p class="radin-club-poll-note">برای ثبت رأی، ابتدا وارد حساب کاربری‌ات شو.</p>')) +
          '</article>';
      }).join("");
    } catch (error) {
      host.innerHTML = '<div class="radin-club-polls-empty">' + escapeHtml(error.message) + '</div>';
    }
  }

  function open() {
    close();
    const modal = document.createElement("div");
    modal.id = modalId;
    modal.className = "radin-club-polls-overlay";
    modal.innerHTML = '<section class="radin-club-polls-dialog" role="dialog" aria-modal="true" aria-labelledby="radinClubPollsTitle"><header><div><small>RADIN · CUSTOMER CLUB</small><h2 id="radinClubPollsTitle">نظرسنجی‌های باشگاه</h2><p>نظر تو به بهتر شدن تجربه رادین کمک می‌کند.</p></div><button type="button" data-polls-close aria-label="بستن">×</button></header><div class="radin-club-polls-content"></div></section>';
    document.body.appendChild(modal);
    modal.addEventListener("click", event => { if (event.target === modal || event.target.closest("[data-polls-close]")) close(); });
    void renderPolls();
  }

  document.addEventListener("click", async event => {
    const trigger = event.target.closest("[data-club-open-polls]");
    if (trigger) { event.preventDefault(); open(); return; }
    const submit = event.target.closest("[data-poll-submit]");
    if (!submit) return;
    const pollId = submit.dataset.pollSubmit;
    const selected = document.querySelector('#' + modalId + ' input[name="radin-poll-' + CSS.escape(pollId) + '"]:checked');
    if (!selected) { submit.textContent = "اول یک گزینه انتخاب کن"; return; }
    submit.disabled = true;
    try {
      await request("/customer/club/polls/" + encodeURIComponent(pollId) + "/vote", {
        method:"POST", body:JSON.stringify({ optionIndex:Number(selected.value) })
      });
      await renderPolls();
    } catch (error) {
      submit.disabled = false;
      submit.textContent = error.message || "ثبت رأی انجام نشد";
    }
  });
  document.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
})();
