/* EcoTaxi v2 — chat (passenger / driver — pillow with admin) */
(function () {
  const u = EcoAuth.user();
  if (!u) return;

  async function loadMessages() {
    try {
      const list = await EcoAPI.get('/api/chat/messages');
      renderMessages(list);
    } catch (e) {
      document.getElementById('chatMessages').innerHTML =
        '<div class="text-danger">Ошибка: ' + e.message + '</div>';
    }
  }

  function renderMessages(list) {
    const root = document.getElementById('chatMessages');
    if (!list.length) {
      root.innerHTML =
        '<div class="muted text-center">Напишите свой первый вопрос — оператор поддержки ответит вам в ближайшее время.</div>';
      return;
    }
    root.innerHTML = list
      .map((m) => {
        const own = m.sender_id === u.id;
        return `
        <div class="chat-bubble ${own ? 'own' : 'peer'}">
          ${escapeHtml(m.message)}
          <span class="time">${formatTime(m.created_at)}${own ? '' : ' · поддержка'}</span>
        </div>`;
      })
      .join('');
    root.scrollTop = root.scrollHeight;
  }

  document.getElementById('chatForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try {
      await EcoAPI.post('/api/chat/send', { message: text });
      await loadMessages();
    } catch (e) {
      alert(e.message);
    }
  });

  loadMessages();
  setInterval(loadMessages, 5000);
})();
