// dashboard.js — calendário + agendamentos (em memória) + busca
(() => {
  // ---------- Elementos da página (guardas para evitar erros)
  const calendarEl = document.getElementById("calendar");
  const compSection = document.querySelector(".compromissos");
  const searchInput = document.querySelector(".search");
  const btnNovoAg = document.getElementById("btnNovoAgendamento");
  const modal = document.getElementById("modalAgendamento");
  const closeModal = document.getElementById("closeModalBtn");
  const cancelarModal = document.getElementById("cancelarModal");
  const formAg = document.getElementById("formAgendamento");

  // ---------- Dados (memória)
  // Exemplo inicial — você pode editar/remover se quiser começar vazia
  let agendamentos = [
    { nome: "Maria Silva", tipo: "Consulta", data: "2025-12-04", hora: "09:00", obs: "Retorno cardiológico" },
    { nome: "João Santos", tipo: "Exame", data: "2025-12-04", hora: "10:30", obs: "Hemograma" },
    { nome: "Ana Costa", tipo: "Tratamento", data: "2025-12-07", hora: "14:00", obs: "Fisioterapia" }
  ];

  // calendar state
  const monthNames = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  let currentDate = new Date(); // mês/ano mostrado
  let selectedDayKey = null;    // 'YYYY-MM-DD' selecionado

  // ---------- Helpers
  function pad(n){ return String(n).padStart(2,"0"); }
  function formatKeyFromParts(y,m,d){ return `${y}-${pad(m)}-${pad(d)}`; }
  function formatKeyFromDate(d){ return formatKeyFromParts(d.getFullYear(), d.getMonth()+1, d.getDate()); }

  function countEventsOn(key){
    return agendamentos.filter(a => a.data === key).length;
  }
  function eventsOn(key){
    return agendamentos.filter(a => a.data === key).sort((x,y)=>x.hora.localeCompare(y.hora));
  }

  // ---------- Render do calendário (usa classes já presentes no CSS: calendar-header, calendar-grid, day)
  function renderCalendar(){
    if(!calendarEl) return;

    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDayWeek = new Date(year, month, 1).getDay(); // 0..6
    const daysInMonth = new Date(year, month+1, 0).getDate();

    let html = `
      <div class="calendar-header">
        <button id="prevMonth">◀</button>
        <h3>${monthNames[month]} ${year}</h3>
        <button id="nextMonth">▶</button>
      </div>

      <div class="calendar-grid">
        <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
    `;

    // espaços vazios antes do 1º dia
    for(let i=0;i<firstDayWeek;i++) html += `<div class="empty"></div>`;

    // dias do mês
    for(let d=1; d<=daysInMonth; d++){
      const key = formatKeyFromParts(year, month+1, d);
      const count = countEventsOn(key);
      const badgeHtml = count>0 ? `<div class="badge-calendar">${count}</div>` : "";
      const isSelected = selectedDayKey === key ? "selected-day" : "";
      html += `<div class="day ${isSelected}" data-day="${d}" data-key="${key}">${d}${badgeHtml}</div>`;
    }

    html += `</div>`;
    calendarEl.innerHTML = html;

    // hooks
    document.getElementById("prevMonth").onclick = () => {
      currentDate.setMonth(currentDate.getMonth()-1);
      selectedDayKey = null;
      renderCalendar();
      renderCompromissosForSelected(); // limpa painel
    };
    document.getElementById("nextMonth").onclick = () => {
      currentDate.setMonth(currentDate.getMonth()+1);
      selectedDayKey = null;
      renderCalendar();
      renderCompromissosForSelected();
    };

    // clique nos dias
    calendarEl.querySelectorAll(".day").forEach(dayEl => {
      dayEl.addEventListener("click", () => {
        const key = dayEl.getAttribute("data-key");
        selectedDayKey = key;
        // reaplica seleção visual
        calendarEl.querySelectorAll(".day").forEach(d=>d.classList.remove("selected-day"));
        dayEl.classList.add("selected-day");
        // mostra compromissos
        renderCompromissosForSelected();
      });
    });
  }

  // ---------- Render da seção de compromissos (usa .compromissos)
  function renderCompromissosForSelected(){
    if(!compSection) return;
    compSection.innerHTML = ""; // limpar

    if(!selectedDayKey){
      // se nenhum dia selecionado, mostra título e últimos agendamentos (ex.: próximos)
      compSection.innerHTML = `<h2>Próximos compromissos</h2>`;
      const upcoming = agendamentos.slice().sort((a,b)=>{
        if(a.data === b.data) return a.hora.localeCompare(b.hora);
        return a.data.localeCompare(b.data);
      }).slice(0,6);

      if(upcoming.length===0){
        compSection.innerHTML += `<p class="muted">Nenhum compromisso agendado.</p>`;
        return;
      }

      upcoming.forEach(a => {
        compSection.innerHTML += renderCompItemHtml(a);
      });
      return;
    }

    const events = eventsOn(selectedDayKey);
    const prettyDate = selectedDayKey.replace(/(\d{4})-(\d{2})-(\d{2})/,"$3/$2/$1");
    compSection.innerHTML = `<h2>Compromissos em ${prettyDate}</h2>`;

    if(events.length===0){
      compSection.innerHTML += `<p class="muted">Nenhum compromisso neste dia.</p>`;
      return;
    }

    events.forEach(e => compSection.innerHTML += renderCompItemHtml(e));
  }

  function renderCompItemHtml(a){
    return `
      <div class="comp-item">
        <div class="comp-name">${escapeHtml(a.nome)}</div>
        <div class="comp-status ${a.tipo? 'confirm':''}">${escapeHtml(a.tipo)}</div>
        <div class="comp-info">${escapeHtml(a.hora)} • ${escapeHtml(a.obs || '')}</div>
      </div>
    `;
  }

  // pequeno escape para evitar injeção se for copiar nomes externos
  function escapeHtml(s){
    if(!s) return "";
    return String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  }

  // ---------- Modal open/close & form submit
  function safeQuery(id){ return document.getElementById(id); }

  if(btnNovoAg && modal){
    btnNovoAg.addEventListener("click", () => {
      modal.classList.remove("hidden");
      // opcional: se houver uma data selecionada, preenche o campo data automaticamente
      const dataInput = safeQuery("dataAg");
      if(dataInput && selectedDayKey) dataInput.value = selectedDayKey;
    });
  }

  if(closeModal) closeModal.addEventListener("click", ()=> modal.classList.add("hidden"));
  if(cancelarModal) cancelarModal.addEventListener("click", ()=> modal.classList.add("hidden"));

  if(formAg){
    formAg.addEventListener("submit", (e)=>{
      e.preventDefault();
      const nome = (safeQuery("pacienteNome")?.value || "").trim();
      const tipo = (safeQuery("tipoCompromisso")?.value || "").trim();
      const dataVal = (safeQuery("dataAg")?.value || "").trim(); // formato yyyy-mm-dd
      const hora = (safeQuery("horaAg")?.value || "").trim();
      const obs = (safeQuery("obsAg")?.value || "").trim();

      if(!nome || !dataVal || !hora){
        alert("Preencha nome, data e hora.");
        return;
      }

      const novo = { nome, tipo, data: dataVal, hora, obs };
      agendamentos.push(novo);

      // atualiza UI
      modal.classList.add("hidden");
      formAg.reset();
      renderCalendar();
      // se inserir em dia selecionado, atualizar painel
      if(selectedDayKey === dataVal) renderCompromissosForSelected();
    });
  }

  // ---------- Busca: quando o usuário digita, filtra agendamentos (por nome)
  if(searchInput && compSection){
    searchInput.addEventListener("input", ()=>{
      const termo = (searchInput.value || "").toLowerCase().trim();
      if(termo === ""){
        // se vazio, mostra compromissos do dia selecionado ou próximos
        renderCompromissosForSelected();
        return;
      }
      const filtrados = agendamentos.filter(a => a.nome.toLowerCase().includes(termo));
      compSection.innerHTML = `<h2>Resultados da busca</h2>`;
      if(filtrados.length === 0){
        compSection.innerHTML += `<p class="muted">Nenhum paciente/encontro encontrado.</p>`;
        return;
      }
      filtrados.sort((a,b)=> (a.data + a.hora).localeCompare(b.data + b.hora));
      filtrados.forEach(a => compSection.innerHTML += renderCompItemHtml(a));
    });
  }

  // ---------- Inicializações
  renderCalendar();
  // garante que painel inicial exiba próximos
  renderCompromissosForSelected();

})();
