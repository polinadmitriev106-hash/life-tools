"use strict";

/* =========================================================
   LIFE TOOLS — калькулятор стоимости товаров и услуг
   Пересчитывает итог при любом изменении полей,
   не пропускает отрицательные значения и NaN.
   ========================================================= */

const costForm = document.getElementById("costForm");

if (costForm) {
  const nameInput = document.getElementById("itemName");
  const priceInput = document.getElementById("unitPrice");
  const quantityInput = document.getElementById("quantity");
  const discountInput = document.getElementById("discount");
  const extraInput = document.getElementById("extraCosts");

  const groupPrice = document.getElementById("groupPrice");
  const groupQuantity = document.getElementById("groupQuantity");
  const groupDiscount = document.getElementById("groupDiscount");
  const groupExtra = document.getElementById("groupExtra");

  const totalValue = document.getElementById("totalValue");
  const totalNote = document.getElementById("totalNote");
  const baseValue = document.getElementById("baseValue");
  const discountLabel = document.getElementById("discountLabel");
  const discountValue = document.getElementById("discountValue");
  const extraValue = document.getElementById("extraValue");
  const unitAfterValue = document.getElementById("unitAfterValue");

  const copyButton = document.getElementById("copyButton");
  const copyStatus = document.getElementById("copyStatus");

  /* ---------- Форматирование ---------- */

  const money = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });

  const plain = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 2
  });

  const formatMoney = (value) => money.format(round(value));
  const formatNumber = (value) => plain.format(round(value));

  // убираем хвосты вида 0.30000000000000004
  function round(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  /* ---------- Разбор введённых значений ---------- */

  // возвращает число и признак ошибки; пустое поле — это 0 без ошибки
  function readNumber(input) {
    const raw = String(input.value).trim().replace(/\s+/g, "").replace(",", ".");

    if (raw === "") return { value: 0, empty: true };
    if (raw === "-" || raw === "." || raw === "-.") return { value: 0, invalid: true };

    const value = Number(raw);
    if (!Number.isFinite(value)) return { value: 0, invalid: true };

    return { value: round(value) };
  }

  function markInvalid(group, invalid) {
    group.classList.toggle("is-invalid", Boolean(invalid));
  }

  /* ---------- Расчёт ---------- */

  function calculate() {
    const price = readNumber(priceInput);
    const quantity = readNumber(quantityInput);
    const discount = readNumber(discountInput);
    const extra = readNumber(extraInput);

    // отрицательных значений быть не должно — обнуляем и показываем ошибку
    const priceInvalid = price.invalid || price.value < 0;
    const quantityInvalid = quantity.invalid || quantity.value < 0;
    const discountInvalid = discount.invalid || discount.value < 0 || discount.value > 100;
    const extraInvalid = extra.invalid || extra.value < 0;

    markInvalid(groupPrice, priceInvalid);
    markInvalid(groupQuantity, quantityInvalid);
    markInvalid(groupDiscount, discountInvalid);
    markInvalid(groupExtra, extraInvalid);

    const safePrice = priceInvalid ? 0 : price.value;
    const safeQuantity = quantityInvalid ? 0 : quantity.value;
    const safeDiscount = discountInvalid ? 0 : discount.value;
    const safeExtra = extraInvalid ? 0 : extra.value;

    const base = round(safePrice * safeQuantity);
    const discountAmount = round(base * safeDiscount / 100);
    const afterDiscount = round(base - discountAmount);
    const total = round(afterDiscount + safeExtra);
    const unitAfter = safeQuantity > 0 ? round(afterDiscount / safeQuantity) : 0;

    // вывод
    totalValue.textContent = formatMoney(total);
    baseValue.textContent = formatMoney(base);
    extraValue.textContent = formatMoney(safeExtra);
    unitAfterValue.textContent = formatMoney(unitAfter);

    discountLabel.textContent = safeDiscount > 0
      ? "Скидка " + formatNumber(safeDiscount) + "%"
      : "Скидка";

    discountValue.textContent = discountAmount > 0
      ? "−" + formatMoney(discountAmount)
      : formatMoney(0);

    totalNote.textContent = (priceInvalid || quantityInvalid || discountInvalid || extraInvalid)
      ? "Исправь выделенные поля — в расчёт взяты нули."
      : describe({
          price: safePrice,
          quantity: safeQuantity,
          base: base,
          empty: price.empty && quantity.empty && extra.empty && discount.empty
        });

    return { total: total, base: base, discountAmount: discountAmount, discount: safeDiscount, extra: safeExtra, unitAfter: unitAfter };
  }

  function describe({ price, quantity, base, empty }) {
    if (empty) return "Заполни поля слева — сумма посчитается сама.";
    if (price > 0 && quantity > 0) {
      return formatMoney(price) + " × " + formatNumber(quantity) + " = " + formatMoney(base);
    }
    if (quantity > 1) return "Количество: " + formatNumber(quantity) + " шт.";
    return "Проверь цену и количество — они равны нулю.";
  }

  /* ---------- Копирование результата ---------- */

  function buildReport(result) {
    const title = nameInput.value.trim();
    const lines = [];

    lines.push(title || "Расчёт стоимости");

    const price = readNumber(priceInput).value;
    const quantity = readNumber(quantityInput).value;

    if (price > 0 || quantity > 0) {
      lines.push(
        "Цена за единицу: " + formatMoney(price) +
        " × " + formatNumber(quantity) +
        " = " + formatMoney(result.base)
      );
    } else {
      lines.push("Стоимость без скидки: " + formatMoney(result.base));
    }

    if (result.discount > 0) {
      lines.push("Скидка " + formatNumber(result.discount) + "%: −" + formatMoney(result.discountAmount));
    }

    if (result.extra > 0) {
      lines.push("Дополнительные расходы: " + formatMoney(result.extra));
    }

    if (quantity > 0) {
      lines.push("Цена за единицу со скидкой: " + formatMoney(result.unitAfter));
    }

    lines.push("");
    lines.push("Итого: " + formatMoney(result.total));
    lines.push("Расчёт сделан в LIFE TOOLS: life-tools");

    return lines.join("\n");
  }

  async function copyResult() {
    const text = buildReport(calculate());
    let ok = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (error) {
      ok = false;
    }

    // запасной способ — работает и при открытии файла напрямую
    if (!ok) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      document.body.append(area);
      area.select();
      try { ok = document.execCommand("copy"); } catch (error) { ok = false; }
      area.remove();
    }

    copyStatus.textContent = ok
      ? "✓ Расчёт скопирован."
      : "Скопировать не удалось — выделите цифры вручную.";

    if (ok) {
      copyButton.querySelector("span").textContent = "✓";
      setTimeout(() => {
        copyButton.querySelector("span").textContent = "↗";
      }, 2000);
    }
  }

  /* ---------- События ---------- */

  // живой пересчёт при любом изменении
  costForm.addEventListener("input", () => {
    copyStatus.textContent = "";
    calculate();
  });

  costForm.addEventListener("change", () => {
    copyStatus.textContent = "";
    calculate();
  });

  // «Очистить» — сбрасываем форму и возвращаем нули
  costForm.addEventListener("reset", () => {
    [groupPrice, groupQuantity, groupDiscount, groupExtra].forEach((group) => {
      group.classList.remove("is-invalid");
    });

    copyStatus.textContent = "";

    // ждём, пока браузер очистит поля
    setTimeout(calculate, 0);
  });

  copyButton.addEventListener("click", copyResult);

  // защита от вставки отрицательного значения колёсиком/стрелками
  [priceInput, quantityInput, extraInput, discountInput].forEach((input) => {
    input.addEventListener("blur", () => {
      if (String(input.value).trim() === "") return;
      calculate();
    });
  });

  /* ---------- Первый расчёт ---------- */

  calculate();
}

/* ---------- Текущий год в подвале ---------- */

const yearElement = document.getElementById("currentYear");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}
