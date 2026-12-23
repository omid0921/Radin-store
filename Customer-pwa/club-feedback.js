(() => {
  "use strict";

  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[char]));
  const base = String(window.RADIN_CONFIG?.API_BASE_URL || "").replace(/\/+$/, "");
  const token = () => window.RadinCustomerAuth?.getToken?.();

  async function api(path, options = {}) {
    const headers = { "Content-Type":"application/json" };
    if (token()) headers.Authorization = "Bearer " + token();
    const response = await fetch(base + path, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || "ارتباط با سرور برقرار نشد.");
    return data;
  }

  function open() {
    document.getElementById("radinFeedbackModal")?.remove();
    const modal = document.createElement("div");
    modal.id = "radinFeedbackModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:10030;background:#17120dcc;display:grid;place-items:center;padding:12px";
    modal.innerHTML = `
      <section role="dialog" aria-modal="true" aria-labelledby="radinFeedbackTitle"
        style="background:#fffaf3;color:#29231d;border:1px solid #ead8bd;border-radius:20px;padding:18px;width:min(720px,100%);max-height:92vh;overflow:auto;box-shadow:0 18px 55px #0004">
        <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
          <div><small style="color:#a76b32;font-weight:800">RADIN · CUSTOMER VOICE</small><h2 id="radinFeedbackTitle" style="margin:5px 0">صدای تو برای رادین مهم است 💬</h2></div>
          <button type="button" data-close aria-label="بستن" style="border:0;border-radius:10px;padding:9px 12px">✕</button>
        </header>
        <p style="line-height:1.9;color:#6d6256">هر سؤال، ایده، پیشنهاد، انتقاد یا مشکلی داری با ما در میان بگذار. می‌توانی اول با دستیار هوشمند گفت‌وگو کنی یا مستقیم پیامت را ثبت کنی.</p>

        <section style="border:1px solid #ead8bd;border-radius:16px;padding:14px;background:linear-gradient(145deg,#fff,#fff6e9)">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <h3 style="margin:0">🤖 دستیار هوشمند رادین</h3>
            <button type="button" id="rfNewChat" style="border:1px solid #e6d3b8;background:#fff;border-radius:10px;padding:7px 10px">گفت‌وگوی تازه</button>
          </div>
          <p style="font-size:12px;color:#786b5d;line-height:1.8">می‌توانی تایپ کنی یا دکمه میکروفون را بزنی، صحبت کنی و دوباره بزنی تا صدایت به متن تبدیل و برای دستیار ارسال شود. پاسخ را هم می‌توانی با صدای گوشی بشنوی.</p>
          <div id="rfChatLog" aria-live="polite" style="display:grid;gap:9px;max-height:290px;overflow:auto;padding:8px;background:#fff;border-radius:12px">
            <div data-chat-message="assistant" style="background:#fff2df;padding:11px 13px;border-radius:13px;line-height:1.9">سلام! من دستیار هوشمند رادین هستم. درباره انتخاب گوشی و لوازم جانبی، ویژگی محصولات یا هر سؤال و پیشنهادی که داری بپرس. اگر موضوعت نیاز به بررسی فروشگاه داشته باشد، کمکت می‌کنم برای پیگیری ثبتش کنی. 🧡</div>
          </div>
          <div style="display:flex;gap:7px;margin-top:10px">
            <input id="rfChatInput" type="text" maxlength="2000" placeholder="پیامت را اینجا بنویس..." aria-label="پیام برای دستیار هوشمند" style="flex:1;min-width:0;border:1px solid #e4d7c7;border-radius:11px;padding:12px;background:white">
            <button type="button" id="rfMic" aria-label="ورودی صوتی" title="گفتن پیام با صدا" style="border:0;border-radius:11px;padding:0 13px;background:#f2e3cf">🎙️</button>
            <button type="button" id="rfChatSend" style="border:0;border-radius:11px;padding:0 15px;background:#d9792b;color:white;font-weight:800">ارسال</button>
          </div>
          <p id="rfChatStatus" role="status" aria-live="polite" style="font-size:12px;color:#796b5b"></p>
          <label style="display:flex;gap:8px;align-items:center;font-size:12px;color:#786b5d"><input id="rfAutoSpeak" type="checkbox" checked> پاسخ دستیار با صدای گوشی خوانده شود</label>
          <small style="display:block;margin-top:6px;color:#887b6c;line-height:1.8">صدای ضبط‌شده برای تبدیل به متن به سرویس هوش مصنوعی رادین ارسال می‌شود؛ تا وقتی خودت ثبت پیگیری را نزنی، در پرونده پیام‌های فروشگاه ذخیره نمی‌شود.</small>
          <button type="button" id="rfUseConversation" style="width:100%;border:1px solid #d9a36c;border-radius:11px;padding:11px;background:#fff4e6;color:#8b4d1e;font-weight:800">ثبت این گفت‌وگو برای پیگیری رادین</button>
          <small style="display:block;margin-top:8px;color:#887b6c;line-height:1.8">حریم خصوصی: متن گفت‌وگوی هوشمند تا زمانی که خودت گزینه ثبت برای پیگیری را نزنی، در پرونده پیام‌های فروشگاه ذخیره نمی‌شود.</small>
        </section>

        <hr style="border:0;border-top:1px solid #eadfce;margin:18px 0">
        <h3 style="margin:0 0 8px">📣 ثبت پیشنهاد، انتقاد، شکایت یا سؤال</h3>
        <p style="font-size:12px;color:#786b5d">پیام خصوصی فقط برای مدیریت رادین قابل مشاهده است. انتشار عمومی تنها با اجازه تو و تأیید مدیریت انجام می‌شود.</p>
        <form id="rfForm">
          <label for="rfCategory">موضوع پیام</label>
          <select id="rfCategory" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px">
            <option value="SUGGESTION">پیشنهاد</option><option value="IDEA">ایده جدید</option>
            <option value="COMPLAINT">انتقاد یا شکایت</option><option value="QUESTION">سؤال و درخواست راهنمایی</option><option value="OTHER">سایر موضوعات</option>
          </select>
          <label for="rfTitle">عنوان</label><input id="rfTitle" required minlength="3" maxlength="160" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px">
          <label for="rfBody">متن پیام</label><textarea id="rfBody" required minlength="10" maxlength="5000" rows="5" style="width:100%;padding:10px;border:1px solid #e4d7c7;border-radius:10px"></textarea>
          <label style="display:flex;gap:8px;align-items:flex-start;margin:10px 0"><input id="rfPublic" type="checkbox"> اجازه می‌دهم پس از بررسی مدیریت، پیام و پاسخ آن در باشگاه نمایش داده شود.</label>
          <button class="btn" type="submit">ارسال پیام برای رادین</button><p id="rfMessage" aria-live="polite"></p>
        </form>
        <hr style="border:0;border-top:1px solid #eadfce;margin:18px 0">
        <h4>پیام‌های عمومی پاسخ‌داده‌شده</h4><div id="rfPublicList">در حال دریافت...</div>
        <hr style="border:0;border-top:1px solid #eadfce;margin:18px 0">
        <h4>پیگیری پیام‌های من</h4><button class="btn alt" id="rfMineLoad" type="button">نمایش پیام‌ها و پاسخ‌های رادین</button><div id="rfMine"></div>
      </section>`;
    modal.addEventListener("click", event => {
      if (event.target === modal || event.target.closest("[data-close]")) {
        cleanupVoiceCapture();
        window.speechSynthesis?.cancel?.();
        modal.remove();
      }
    });
    document.body.appendChild(modal);

    const el = id => modal.querySelector("#" + id);
    const history = [];
    const log = el("rfChatLog");

    let mediaRecorder = null;
    let mediaStream = null;
    let voiceChunks = [];
    let voiceTimer = null;
    let voiceStarting = false;
    let discardVoiceOnStop = false;

    function cleanupVoiceCapture() {
      if (voiceTimer) window.clearTimeout(voiceTimer);
      voiceTimer = null;
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        discardVoiceOnStop = true;
        try { mediaRecorder.stop(); } catch (_) {}
      }
      mediaStream?.getTracks?.().forEach(track => track.stop());
      mediaStream = null;
      mediaRecorder = null;
      voiceChunks = [];
      voiceStarting = false;
      if (el("rfMic")) {
        el("rfMic").textContent = "🎙️";
        el("rfMic").title = "شروع ضبط صدا";
      }
    }

    function speakText(text) {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
        el("rfChatStatus").textContent = "خواندن صوتی پاسخ در این مرورگر پشتیبانی نمی‌شود.";
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = "fa-IR";
      utterance.rate = 0.94;
      window.speechSynthesis.speak(utterance);
    }

    function addMessage(role, text) {
      const bubble = document.createElement("div");
      bubble.dataset.chatMessage = role;
      bubble.style.cssText = role === "user"
        ? "justify-self:end;max-width:92%;background:#f2e7d8;padding:11px 13px;border-radius:13px;line-height:1.9;white-space:pre-wrap"
        : "justify-self:start;max-width:96%;background:#fff2df;padding:11px 13px;border-radius:13px;line-height:1.9;white-space:pre-wrap";
      bubble.textContent = text;
      log.appendChild(bubble);
      if (role === "assistant" && window.speechSynthesis && window.SpeechSynthesisUtterance) {
        const speak = document.createElement("button");
        speak.type = "button";
        speak.textContent = "🔊 شنیدن پاسخ";
        speak.style.cssText = "justify-self:start;border:1px solid #ead8bd;background:#fff;border-radius:9px;padding:6px 10px;color:#865020;font-size:12px";
        speak.addEventListener("click", () => speakText(text));
        log.appendChild(speak);
      }
      log.scrollTop = log.scrollHeight;
    }

    async function sendChat() {
      const message = el("rfChatInput").value.trim();
      if (message.length < 2) return;
      if (!base) { el("rfChatStatus").textContent = "نشانی سرویس رادین تنظیم نشده است."; return; }
      el("rfChatInput").value = "";
      addMessage("user", message);
      history.push({role:"user",content:message});
      el("rfChatSend").disabled = true;
      el("rfChatStatus").textContent = "دستیار در حال فکر کردن است...";
      try {
        const data = await api("/customer/club/assistant", {
          method:"POST",
          body:JSON.stringify({message,history:history.slice(0,-1).slice(-8)})
        });
        history.push({role:"assistant",content:data.answer});
        addMessage("assistant", data.answer);
        if (el("rfAutoSpeak").checked) speakText(data.answer);
        el("rfChatStatus").textContent = "پاسخ آماده است.";
      } catch (error) {
        history.pop();
        el("rfChatStatus").textContent = error.message;
        addMessage("assistant", "فعلاً نتوانستم پاسخ بگیرم. می‌توانی پیامت را در فرم پایین ثبت کنی تا رادین بررسی کند.");
      } finally {
        el("rfChatSend").disabled = false;
        el("rfChatInput").focus();
      }
    }

    el("rfChatSend").addEventListener("click", sendChat);
    el("rfChatInput").addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); sendChat(); }
    });
    el("rfNewChat").addEventListener("click", () => {
      cleanupVoiceCapture();
      window.speechSynthesis?.cancel?.();
      history.length = 0;
      log.innerHTML = "";
      addMessage("assistant", "گفت‌وگوی تازه شروع شد. چطور می‌توانم راهنمایی‌ات کنم؟");
      el("rfChatStatus").textContent = "";
    });

    async function toggleVoiceCapture() {
      if (mediaRecorder?.state === "recording") {
        el("rfMic").disabled = true;
        el("rfMic").textContent = "⌛";
        el("rfChatStatus").textContent = "ضبط تمام شد؛ در حال آماده‌سازی صدا...";
        mediaRecorder.stop();
        return;
      }
      if (voiceStarting) return;
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        el("rfChatStatus").textContent = "ضبط صدا در این مرورگر پشتیبانی نمی‌شود؛ لطفاً پیام را تایپ کن.";
        return;
      }

      voiceStarting = true;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
        });
        const supportedTypes = [
          "audio/webm;codecs=opus", "audio/webm",
          "audio/mp4", "audio/ogg;codecs=opus"
        ];
        const mimeType = supportedTypes.find(type => window.MediaRecorder.isTypeSupported(type));
        mediaRecorder = new window.MediaRecorder(mediaStream, mimeType ? { mimeType } : undefined);
        discardVoiceOnStop = false;
        voiceChunks = [];
        mediaRecorder.ondataavailable = event => {
          if (event.data?.size) voiceChunks.push(event.data);
        };
        mediaRecorder.onerror = () => {
          cleanupVoiceCapture();
          el("rfMic").disabled = false;
          el("rfChatStatus").textContent = "ضبط صدا با خطا روبه‌رو شد؛ دوباره تلاش کن.";
        };
        mediaRecorder.onstop = async () => {
          if (discardVoiceOnStop) {
            discardVoiceOnStop = false;
            mediaRecorder = null;
            voiceChunks = [];
            return;
          }
          if (voiceTimer) window.clearTimeout(voiceTimer);
          voiceTimer = null;
          mediaStream?.getTracks?.().forEach(track => track.stop());
          mediaStream = null;
          const audioType = mediaRecorder?.mimeType || voiceChunks[0]?.type || "audio/webm";
          const blob = new Blob(voiceChunks, { type: audioType });
          mediaRecorder = null;
          voiceChunks = [];
          el("rfMic").disabled = false;
          el("rfMic").textContent = "🎙️";
          el("rfMic").title = "شروع ضبط صدا";
          if (blob.size < 1000) {
            el("rfChatStatus").textContent = "صدای ضبط‌شده خیلی کوتاه بود؛ دوباره صحبت کن.";
            return;
          }
          if (blob.size > 5 * 1024 * 1024) {
            el("rfChatStatus").textContent = "حجم صدا زیاد شد؛ لطفاً کوتاه‌تر صحبت کن.";
            return;
          }

          el("rfChatStatus").textContent = "در حال تبدیل صدای تو به متن فارسی...";
          try {
            const formData = new FormData();
            const extension = audioType.includes("mp4") ? "mp4" : audioType.includes("ogg") ? "ogg" : "webm";
            formData.append("audio", blob, "radin-voice." + extension);
            const headers = {};
            if (token()) headers.Authorization = "Bearer " + token();
            const response = await fetch(base + "/customer/club/assistant/transcribe", {
              method: "POST",
              headers,
              body: formData
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(data.message || "تبدیل صدا به متن انجام نشد.");
            el("rfChatInput").value = String(data.transcript || "").trim();
            if (el("rfChatInput").value.length < 2) throw new Error("گفتار واضحی تشخیص داده نشد؛ دوباره امتحان کن.");
            el("rfChatStatus").textContent = "صدایت تشخیص داده شد؛ در حال ارسال پیام به دستیار...";
            sendChat();
          } catch (error) {
            el("rfChatStatus").textContent = error.message || "ارسال صدای ضبط‌شده ناموفق بود.";
          }
        };
        mediaRecorder.start(250);
        voiceStarting = false;
        el("rfMic").textContent = "⏹️";
        el("rfMic").title = "پایان ضبط و ارسال گفتار";
        el("rfChatStatus").textContent = "در حال شنیدن صدای تو... برای پایان، دوباره دکمه را بزن.";
        voiceTimer = window.setTimeout(() => {
          if (mediaRecorder?.state === "recording") {
            el("rfChatStatus").textContent = "زمان ضبط به ۳۰ ثانیه رسید؛ در حال ارسال...";
            mediaRecorder.stop();
          }
        }, 30000);
      } catch (error) {
        cleanupVoiceCapture();
        el("rfMic").disabled = false;
        const message = error?.name === "NotAllowedError"
          ? "اجازه استفاده از میکروفون داده نشد؛ مجوز میکروفون سایت را فعال کن."
          : "دسترسی به میکروفون ممکن نشد؛ مجوزها و اتصال گوشی را بررسی کن.";
        el("rfChatStatus").textContent = message;
      }
    }

    el("rfMic").addEventListener("click", toggleVoiceCapture);

    el("rfUseConversation").addEventListener("click", () => {
      if (!history.length) {
        el("rfChatStatus").textContent = "ابتدا گفت‌وگویی انجام بده.";
        return;
      }
      const transcript = history.map(item => (item.role === "user" ? "مشتری: " : "دستیار رادین: ") + item.content).join("\n\n");
      el("rfCategory").value = /شکایت|ناراضی|خراب|مشکل|اعتراض/i.test(transcript) ? "COMPLAINT" : "QUESTION";
      el("rfTitle").value = "درخواست پیگیری گفت‌وگو با دستیار هوشمند رادین";
      el("rfBody").value = transcript.slice(0, 4900);
      el("rfMessage").textContent = "گفت‌وگو به فرم پیگیری منتقل شد. پس از ورود به حساب، پیام را ارسال کن.";
      el("rfBody").scrollIntoView({behavior:"smooth",block:"center"});
    });

    api("/customer/club/feedback/public").then(data => {
      el("rfPublicList").innerHTML = data.items.length
        ? data.items.map(item => `<article style="border-bottom:1px solid #eee;padding:10px 0"><strong>${esc(item.title)}</strong><p style="white-space:pre-wrap">${esc(item.body)}</p><b>پاسخ رادین:</b><p style="white-space:pre-wrap">${esc(item.adminReply || "")}</p></article>`).join("")
        : "هنوز پیام عمومی منتشر نشده است.";
    }).catch(error => { el("rfPublicList").textContent = error.message; });

    el("rfForm").addEventListener("submit", async event => {
      event.preventDefault();
      if (!token()) {
        el("rfMessage").textContent = "برای ارسال و پیگیری پیام ابتدا وارد حساب کاربری شو.";
        return;
      }
      try {
        const data = await api("/customer/club/feedback", {
          method:"POST",
          body:JSON.stringify({
            category:el("rfCategory").value,
            title:el("rfTitle").value.trim(),
            body:el("rfBody").value.trim(),
            wantsPublic:el("rfPublic").checked
          })
        });
        el("rfMessage").textContent = data.message + " از بخش پیگیری پیام‌های من می‌توانی پاسخ رادین را ببینی.";
        el("rfForm").reset();
      } catch (error) {
        el("rfMessage").textContent = error.message;
      }
    });

    el("rfMineLoad").addEventListener("click", async () => {
      if (!token()) { el("rfMine").textContent = "برای پیگیری پیام‌ها وارد حساب کاربری شو."; return; }
      try {
        const data = await api("/customer/club/feedback/mine");
        const labels = {NEW:"جدید",IN_REVIEW:"در حال بررسی",ANSWERED:"پاسخ داده‌شده",CLOSED:"بسته‌شده"};
        el("rfMine").innerHTML = data.items.length
          ? data.items.map(item => `<article style="padding:10px 0;border-bottom:1px solid #eee"><strong>${esc(item.title)}</strong><p>وضعیت: ${labels[item.status] || esc(item.status)}</p><p style="white-space:pre-wrap">${esc(item.body)}</p>${item.adminReply ? `<p><b>پاسخ رادین:</b> ${esc(item.adminReply)}</p>` : ""}</article>`).join("")
          : "هنوز پیامی ارسال نکرده‌ای.";
      } catch (error) { el("rfMine").textContent = error.message; }
    });
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (!button.hasAttribute("data-radin-assistant-open") &&
        !button.textContent.includes("پیشنهاد به رادین") &&
        !button.textContent.includes("صدای مشتری") &&
        !button.textContent.includes("دستیار هوشمند")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    open();
  }, true);
})();
