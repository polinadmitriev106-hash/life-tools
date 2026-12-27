"use strict";

/* =========================================================
   LIFE TOOLS — калькулятор личного бюджета
   Доходы и расходы по категориям, фильтры, экспорт в CSV.
   Данные лежат в localStorage и никуда не отправляются.
   ========================================================= */

const budgetForm = document.getElementById("budgetForm");

if (budgetForm) {
  /* ---------- Ссылки на элементы ---------- */

  const categorySelect = document.getElementById("category");
  const customInput = document.getElementById("customCategory");
  const groupCustom = document.getElementById("groupCustom");
  const amountInput = document.getElementById("amount");
  const groupAmount = document.getElementById("groupAmount");
  const dateInput = document.getElementById("date");
  const groupDate = document.getElementById("groupDate");
  const commentInput = document.getElementById("comment");

  const submitButton = document.getElementById("submitButton");
  const cancelEdit = document.getElementById("cancelEdit");
  const formTitle = document.getElementById("formTitle");
  const formSubtitle = document.getElementById("formSubtitle");

  const totalIncome = document.getElementById("totalIncome");
  const totalExpense = document.getElementById("totalExpense");
  const totalBalance = document.getElementById("totalBalance");
  const balanceNote = document.getElementById("balanceNote");
  const expensePercent = document.getElementById("expensePercent");
  const percentNote = document.getElementById("percentNote");
  const totalSavings = document.getElementById("totalSavings");
  const savingsNote = document.getElementById("savingsNote");
  const incomeCount = document.getElementById("incomeCount");
  const expenseCount = document.getElementById("expenseCount");

  const operationsList = document.getElementById("operationsList");
  const listEmpty = document.getElementById("listEmpty");
  const operationsCount = document.getElementById("operationsCount");
  const typeFilter = document.getElementById("typeFilter");
  const filterCategory = document.getElementById("filterCategory");
  const periodFilter = document.getElementById("periodFilter");
  const customRange = document.getElementById("customRange");
  const dateFrom = document.getElementById("dateFrom");
  const dateTo = document.getElementById("dateTo");

  const exportButton = document.getElementById("exportButton");
  const clearButton = document.getElementById("clearButton");
  const statusMessage = document.getElementById("statusMessage");

  /* ---------- Данные ---------- */

  const STORAGE_KEY = "life-tools.budget.v1";
  const CUSTOM = "__custom__";

  const CATEGORIES = {
    income: ["Зарплата", "Подработка", "Бизнес", "Дополнительный доход"],
    expense: ["Продукты", "Жильё", "Транспорт", "Здоровье", "Покупки", "Развлечения", "Подписки", "Другое"]
  };

  let operations = load();
  let editingId = null;
  let activeType = "all";

  const money = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });

  const formatMoney = (value) => money.format(Math.round((Number(value) || 0) * 100) / 100);

  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  const formatDate = (iso) => {
    // ждём строку вида «2026-12-27», всё остальное показываем заглушкой
    if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";

    const [y, m, d] = iso.split("-");
    const date = new Date(iso + "T00:00:00");

    // несуществующие даты вроде 31 февраля браузер «переносит» на март — сверяем обратно
    if (Number.isNaN(date.getTime()) ||
        date.getFullYear() !== Number(y) ||
        date.getMonth() + 1 !== Number(m) ||
        date.getDate() !== Number(d)) {
      return "—";
    }

    return d + "." + m + "." + y;
  };

  function todayISO() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  /* ---------- Хранилище ---------- */

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];

      // оставляем только корректные записи — на случай правки хранилища руками
      return parsed.filter((item) =>
        item &&
        typeof item === "object" &&
        (item.type === "income" || item.type === "expense") &&
        Number.isFinite(Number(item.amount))
      );
    } catch (error) {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(operations));
      return true;
    } catch (error) {
      status("Не удалось сохранить данные: браузер запретил доступ к хранилищу.");
      return false;
    }
  }

  function status(message) {
    if (!statusMessage) return;
    statusMessage.textContent = message;
    clearTimeout(status.timer);
    status.timer = setTimeout(() => { statusMessage.textContent = ""; }, 3200);
  }

  /* ---------- Категории в форме ---------- */

  function currentType() {
    const checked = budgetForm.querySelector('input[name="opType"]:checked');
    return checked ? checked.value : "income";
  }

  function fillCategories(selected) {
    const type = currentType();

    categorySelect.innerHTML = "";

    CATEGORIES[type].forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      categorySelect.append(option);
    });

    const custom = document.createElement("option");
    custom.value = CUSTOM;
    custom.textContent = "Своя категория…";
    categorySelect.append(custom);

    if (selected && CATEGORIES[type].indexOf(selected) !== -1) {
      categorySelect.value = selected;
    }

    toggleCustomField();
  }

  function toggleCustomField() {
    const isCustom = categorySelect.value === CUSTOM;
    groupCustom.hidden = !isCustom;
    if (!isCustom) {
      customInput.value = "";
      groupCustom.classList.remove("is-invalid");
    }
  }

  /* ---------- Фильтры ---------- */

  function fillFilterCategories() {
    const names = [];

    operations.forEach((op) => {
      if (op.category && names.indexOf(op.category) === -1) names.push(op.category);
    });

    names.sort((a, b) => a.localeCompare(b, "ru"));

    filterCategory.innerHTML = "";

    const all = document.createElement("option");
    all.value = "all";
    all.textContent = "Все категории";
    filterCategory.append(all);

    names.forEach((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      filterCategory.append(option);
    });
  }

  // возвращает границы периода в формате YYYY-MM-DD или null
  function periodRange() {
    const value = periodFilter.value;
    const now = new Date();

    const shift = (days) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
      return d.toISOString().slice(0, 10);
    };

    if (value === "month") {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return [iso(first), iso(last)];
    }

    if (value === "prevMonth") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      return [iso(first), iso(last)];
    }

    if (value === "days30") {
      return [shift(-29), shift(0)];
    }

    if (value === "year") {
      return [now.getFullYear() + "-01-01", now.getFullYear() + "-12-31"];
    }

    if (value === "custom") {
      return [dateFrom.value || null, dateTo.value || null];
    }

    return null;
  }

  function iso(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function visibleOperations() {
    const range = periodRange();

    return operations
      .filter((op) => activeType === "all" || op.type === activeType)
      .filter((op) => filterCategory.value === "all" || op.category === filterCategory.value)
      .filter((op) => {
        if (!range) return true;
        if (range[0] && op.date < range[0]) return false;
        if (range[1] && op.date > range[1]) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.date === b.date) return b.createdAt - a.createdAt;
        return a.date < b.date ? 1 : -1;
      });
  }

  /* ---------- Сводка ---------- */

  function renderSummary(list) {
    const income = list.filter((op) => op.type === "income");
    const expense = list.filter((op) => op.type === "expense");

    const sumIncome = income.reduce((acc, op) => acc + Number(op.amount), 0);
    const sumExpense = expense.reduce((acc, op) => acc + Number(op.amount), 0);
    const balance = sumIncome - sumExpense;
    const percent = sumIncome > 0 ? (sumExpense / sumIncome) * 100 : 0;
    const savings = Math.max(balance, 0);

    totalIncome.textContent = formatMoney(sumIncome);
    totalExpense.textContent = formatMoney(sumExpense);
    totalBalance.textContent = formatMoney(balance);
    expensePercent.textContent = sumIncome > 0
      ? Math.round(percent) + "%"
      : "—";
    totalSavings.textContent = formatMoney(savings);

    incomeCount.textContent = income.length + " " + plural(income.length, "операция", "операции", "операций");
    expenseCount.textContent = expense.length + " " + plural(expense.length, "операция", "операции", "операций");

    balanceNote.textContent = balance < 0
      ? "перерасход: расходы больше доходов"
      : "доходы минус расходы";

    if (sumIncome === 0 && sumExpense === 0) {
      percentNote.textContent = "пока нет данных";
    } else if (sumIncome === 0) {
      percentNote.textContent = "дохода за период нет";
    } else if (percent <= 70) {
      percentNote.textContent = "здоровый уровень расходов";
    } else if (percent <= 100) {
      percentNote.textContent = "расходы почти равны доходу";
    } else {
      percentNote.textContent = "тратишь больше, чем получаешь";
    }

    savingsNote.textContent = sumIncome > 0
      ? "норма сбережений: " + Math.round((savings / sumIncome) * 100) + "% от дохода"
      : "свободные деньги";
  }

  /* ---------- Список операций ---------- */

  function renderList(list) {
    operationsList.innerHTML = "";

    listEmpty.hidden = list.length > 0;

    operationsCount.textContent = list.length + " " +
      plural(list.length, "запись", "записи", "записей");

    list.forEach((op) => {
      const isIncome = op.type === "income";

      const item = document.createElement("li");
      item.className = "operation " + (isIncome ? "operation--income" : "operation--expense");
      if (op.id === editingId) item.classList.add("is-editing");

      const icon = document.createElement("span");
      icon.className = "operation-icon";
      icon.textContent = isIncome ? "↑" : "↓";
      icon.setAttribute("aria-hidden", "true");

      const main = document.createElement("div");
      main.className = "operation-main";

      const category = document.createElement("span");
      category.className = "operation-category";
      category.textContent = op.category;

      main.append(category);

      if (op.comment) {
        const comment = document.createElement("span");
        comment.className = "operation-comment";
        comment.textContent = op.comment;
        main.append(comment);
      }

      const date = document.createElement("span");
      date.className = "operation-date";
      date.textContent = formatDate(op.date);
      main.append(date);

      const amount = document.createElement("span");
      amount.className = "operation-amount";
      amount.textContent = (isIncome ? "+" : "−") + formatMoney(op.amount);

      const actions = document.createElement("div");
      actions.className = "operation-actions";

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "icon-button";
      editButton.textContent = "✎";
      editButton.title = "Изменить запись";
      editButton.setAttribute("aria-label", "Изменить запись: " + op.category);
      editButton.addEventListener("click", () => startEdit(op.id));

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "icon-button icon-button--danger";
      deleteButton.textContent = "✕";
      deleteButton.title = "Удалить запись";
      deleteButton.setAttribute("aria-label", "Удалить запись: " + op.category);
      deleteButton.addEventListener("click", () => removeOperation(op.id));

      actions.append(editButton, deleteButton);

      item.append(icon, main, amount, actions);
      operationsList.append(item);
    });
  }

  function render() {
    const list = visibleOperations();
    renderSummary(list);
    renderList(list);
  }

  /* ---------- Добавление и правка ---------- */

  function readAmount() {
    const raw = String(amountInput.value).trim().replace(/\s+/g, "").replace(",", ".");
    const value = Number(raw);

    if (raw === "" || !Number.isFinite(value) || value <= 0) return null;

    return Math.round(value * 100) / 100;
  }

  function validate() {
    let ok = true;

    const amount = readAmount();

    groupAmount.classList.toggle("is-invalid", amount === null);
    if (amount === null) ok = false;

    groupDate.classList.toggle("is-invalid", !dateInput.value);
    if (!dateInput.value) ok = false;

    const isCustom = categorySelect.value === CUSTOM;
    const customFilled = customInput.value.trim() !== "";
    groupCustom.classList.toggle("is-invalid", isCustom && !customFilled);
    if (isCustom && !customFilled) ok = false;

    return ok;
  }

  function selectedCategory() {
    return categorySelect.value === CUSTOM
      ? customInput.value.trim()
      : categorySelect.value;
  }

  function resetForm() {
    editingId = null;

    budgetForm.reset();
    budgetForm.querySelector('input[name="opType"][value="income"]').checked = true;

    dateInput.value = todayISO();
    fillCategories();

    groupAmount.classList.remove("is-invalid");
    groupDate.classList.remove("is-invalid");
    groupCustom.classList.remove("is-invalid");

    submitButton.firstChild.textContent = "Добавить операцию ";
    cancelEdit.hidden = true;
    formTitle.textContent = "Новая операция";
    formSubtitle.textContent = "Добавь доход или расход";
  }

  function startEdit(id) {
    const op = operations.find((item) => item.id === id);
    if (!op) return;

    editingId = id;

    budgetForm.querySelector('input[name="opType"][value="' + op.type + '"]').checked = true;
    fillCategories(op.category);

    if (CATEGORIES[op.type].indexOf(op.category) === -1) {
      categorySelect.value = CUSTOM;
      customInput.value = op.category;
      toggleCustomField();
    }

    amountInput.value = op.amount;
    dateInput.value = op.date;
    commentInput.value = op.comment || "";

    groupAmount.classList.remove("is-invalid");
    groupDate.classList.remove("is-invalid");

    submitButton.firstChild.textContent = "Сохранить изменения ";
    cancelEdit.hidden = false;
    formTitle.textContent = "Редактирование записи";
    formSubtitle.textContent = "Измени данные и сохрани";

    render();

    if (window.innerWidth <= 850) {
      budgetForm.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function removeOperation(id) {
    const op = operations.find((item) => item.id === id);
    if (!op) return;

    const label = op.category + " на " + formatMoney(op.amount) + " (" + formatDate(op.date) + ")";

    if (!window.confirm("Удалить запись: " + label + "?")) return;

    operations = operations.filter((item) => item.id !== id);

    if (editingId === id) resetForm();

    save();
    fillFilterCategories();
    render();
    status("Запись удалена.");
  }

  /* ---------- События ---------- */

  budgetForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!validate()) {
      status("Проверь выделенные поля.");
      return;
    }

    const record = {
      type: currentType(),
      category: selectedCategory(),
      amount: readAmount(),
      date: dateInput.value,
      comment: commentInput.value.trim()
    };

    if (editingId) {
      operations = operations.map((op) =>
        op.id === editingId ? Object.assign({}, op, record) : op
      );
      status("Изменения сохранены.");
      resetForm();
    } else {
      operations.push(Object.assign({ id: "op_" + Date.now() + "_" + Math.random().toString(16).slice(2, 8), createdAt: Date.now() }, record));
      status("Операция добавлена.");
      resetForm();
    }

    save();
    fillFilterCategories();
    render();
  });

  budgetForm.addEventListener("change", (event) => {
    if (event.target.name === "opType") {
      fillCategories();
    }
  });

  categorySelect.addEventListener("change", toggleCustomField);

  cancelEdit.addEventListener("click", () => {
    resetForm();
    render();
    status("Редактирование отменено.");
  });

  typeFilter.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-filter]");
    if (!button) return;

    activeType = button.dataset.filter;

    Array.from(typeFilter.querySelectorAll("button")).forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });

    render();
  });

  filterCategory.addEventListener("change", render);

  periodFilter.addEventListener("change", () => {
    customRange.hidden = periodFilter.value !== "custom";
    render();
  });

  [dateFrom, dateTo].forEach((input) => input.addEventListener("change", render));

  // ввод в форме — убираем подсветку ошибок
  [amountInput, dateInput, customInput].forEach((input) => {
    input.addEventListener("input", () => {
      groupAmount.classList.remove("is-invalid");
      groupDate.classList.remove("is-invalid");
      groupCustom.classList.remove("is-invalid");
    });
  });

  /* ---------- Экспорт в CSV ---------- */

  function csvCell(value) {
    const text = String(value === null || value === undefined ? "" : value);
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportCsv() {
    const list = visibleOperations();

    if (!list.length) {
      status("Экспортировать нечего: под текущий фильтр не попала ни одна запись.");
      return;
    }

    const rows = [["Дата", "Тип", "Категория", "Сумма", "Комментарий"]];

    list.forEach((op) => {
      rows.push([
        formatDate(op.date),
        op.type === "income" ? "Доход" : "Расход",
        op.category,
        String(op.amount).replace(".", ","),
        op.comment || ""
      ]);
    });

    const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });

    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "life-tools-budget-" + todayISO() + ".csv";
    document.body.append(link);
    link.click();
    URL.revokeObjectURL(link.href);
    link.remove();

    status("Файл CSV сохранён: " + list.length + " " +
      plural(list.length, "запись", "записи", "записей") + ".");
  }

  exportButton.addEventListener("click", exportCsv);

  /* ---------- Очистка данных ---------- */

  clearButton.addEventListener("click", () => {
    if (!operations.length) {
      status("Список и так пуст.");
      return;
    }

    const confirmed = window.confirm(
      "Удалить все операции (" + operations.length + ")? Это действие нельзя отменить."
    );

    if (!confirmed) return;

    operations = [];
    save();
    resetForm();
    fillFilterCategories();
    render();
    status("Все данные удалены.");
  });

  /* ---------- Старт ---------- */

  dateInput.value = todayISO();
  fillCategories();
  fillFilterCategories();
  render();
}

/* ---------- Текущий год в подвале ---------- */

const yearElement = document.getElementById("currentYear");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}
