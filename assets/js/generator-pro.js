"use strict";

/* LIFE TOOLS — PRO-режим генератора объявлений (тестовая версия).
   Этап 1: всё работает в браузере. Ни сервера, ни сетевых запросов,
   ни ключей, ни оплаты.

   С generator.js файл общается ТОЛЬКО через DOM: скрытое поле
   #generatorMode внутри формы. Никаких общих глобальных имён —
   вся логика заперта в IIFE, наружу не отдаётся ничего.

   Роли разделены так: в бесплатном режиме отправку формы обрабатывает
   generator.js, в режиме PRO — этот файл. Каждый на входе проверяет
   режим и, если он чужой, выходит из обработчика. Двойной генерации
   не получается, и ни один из файлов не зависит от порядка загрузки. */

(function () {

  // Разметки нет — файл молча ничего не делает,
  // страница остаётся обычным бесплатным генератором.
  const form = document.getElementById("adForm");
  const modeSwitch = document.getElementById("modeSwitch");
  const modeInput = document.getElementById("generatorMode");

  if (!form || !modeSwitch || !modeInput) {
    return;
  }

  const modeNote = document.getElementById("modeNote");
  const modeButtons = modeSwitch.querySelectorAll("[data-mode]");
  const generateButton = document.getElementById("generateButton");

  const avitoGroup = document.getElementById("avitoGroup");
  const avitoInput = document.getElementById("avitoMode");
  const contactGroup = document.getElementById("contactGroup");

  const categoryInput = document.getElementById("category");
  const titleInput = document.getElementById("title");
  const descriptionInput = document.getElementById("description");
  const priceInput = document.getElementById("price");
  const locationInput = document.getElementById("location");
  const styleInput = document.getElementById("style");
  const contactInput = document.getElementById("contact");

  const emptyState = document.getElementById("emptyState");
  const freeResult = document.getElementById("resultContent");
  const proResult = document.getElementById("proResultContent");
  const proVariants = document.getElementById("proVariants");
  const proStatus = document.getElementById("proStatus");
  const proModeLabel = document.getElementById("proModeLabel");

  if (!avitoInput || !styleInput || !proResult || !proVariants) {
    return;
  }

  const AVITO_TITLE_LIMIT = 50;

  // Тона PRO. Значения намеренно не совпадают со значениями
  // бесплатного селектора: даже при случайном сбое переключения
  // режима чужой код не примет тон за свой стиль.
  const PRO_STYLES = [
    { value: "pro-business", label: "Деловой" },
    { value: "pro-selling", label: "Продающий" },
    { value: "pro-friendly", label: "Дружелюбный" }
  ];

  const CATEGORY_LABELS = {
    service: "Услуги",
    product: "Товары",
    car: "Автомобили",
    property: "Недвижимость",
    job: "Работа",
    other: "Объявление"
  };

  const MODE_NOTES = {
    free: "Бесплатный режим: три стиля подачи и один готовый текст.",
    pro: "Режим PRO (тестовая версия, бесплатно): три тона подачи, три варианта текста в выбранном тоне. Данные по-прежнему обрабатываются в браузере."
  };

  const BUTTON_LABELS = {
    free: "✦ Создать объявление",
    pro: "✦ Создать три варианта"
  };

  // Запоминаем бесплатные стили прямо из разметки, чтобы не держать
  // их список в двух местах: generator.html остаётся единственным источником.
  const freeStyles = Array.from(styleInput.options).map(function (option) {
    return { value: option.value, label: option.textContent.trim() };
  });

  // ---------------------------------------------------------------
  // Режим
  // ---------------------------------------------------------------

  function applyStyles(styles) {
    styleInput.textContent = "";

    styles.forEach(function (style) {
      const option = document.createElement("option");
      option.value = style.value;
      option.textContent = style.label;
      styleInput.appendChild(option);
    });
  }

  function clearResults() {
    if (emptyState) emptyState.hidden = false;
    if (freeResult) freeResult.hidden = true;
    if (proResult) proResult.hidden = true;
    if (proVariants) proVariants.textContent = "";
    if (proStatus) proStatus.textContent = "";
  }

  function syncContactVisibility() {
    // На Авито контакты в тексте запрещены: поле убираем совсем,
    // чтобы не подставить телефон или мессенджер в готовое объявление.
    if (contactGroup) {
      contactGroup.hidden = modeInput.value === "pro" && avitoInput.checked;
    }
  }

  function setMode(mode) {
    const isPro = mode === "pro";

    modeInput.value = isPro ? "pro" : "free";

    Array.prototype.forEach.call(modeButtons, function (button) {
      const active = button.dataset.mode === mode;

      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    applyStyles(isPro ? PRO_STYLES : freeStyles);

    if (avitoGroup) avitoGroup.hidden = !isPro;
    if (!isPro) avitoInput.checked = false;

    if (modeNote) modeNote.textContent = MODE_NOTES[mode];
    if (generateButton) generateButton.textContent = BUTTON_LABELS[mode];
    if (proModeLabel) proModeLabel.textContent = isPro ? "PRO · ТЕСТ" : "";

    syncContactVisibility();

    // Смена режима всегда начинается с чистого листа:
    // текст из другого режима не должен выглядеть как текущий результат.
    clearResults();
  }

  Array.prototype.forEach.call(modeButtons, function (button) {
    button.addEventListener("click", function () {
      setMode(button.dataset.mode);
    });
  });

  avitoInput.addEventListener("change", syncContactVisibility);

  // ---------------------------------------------------------------
  // Правила Авито
  // ---------------------------------------------------------------

  // Эмодзи, пиктограммы, стрелки, маркеры и служебные наклейки
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u{1F900}-\u{1F9FF}\u{2190}-\u{21FF}\u{2500}-\u{27BF}\u{2B00}-\u{2BFF}\u{2000}-\u{200F}\u{2022}\u{20E3}\u{FE0F}]/gu;

  // Текстовые смайлы
  const SMILIES = /(:-?\)|:-?\(|;-?\)|:-?D|:-?P|:o\)|8-\))/gi;

  // Слова-приманки в заголовке.
  // Ловушка: \b в JavaScript считает словом только латиницу, цифры
  // и подчёркивание — на кириллице граница слова не срабатывает
  // вообще, и «АКЦИЯ» спокойно осталась бы в заголовке.
  // Поэтому границы заданы явными классами символов.
  const BAIT_WORDS = /(^|[^а-яёa-z])(акция|акции|скидка|скидки|распродажа|выгодно|выгодное|выгодный|выгодная)(?![а-яёa-z])/gi;

  // Контакты и ссылки. На Авито за них блокируют как за лидогенерацию,
  // поэтому в режиме Авито они вырезаются из текста.
  const LINK = /(https?:\/\/\S+|www\.\S+)/gi;
  const EMAIL = /\S+@\S+\.\S+/g;
  const NICKNAME = /@[A-Za-z0-9_.]{3,}/g;
  const PHONE = /\+?\d[\d\s().-]{6,}\d/g;
  const MESSENGER = /(telegram|телеграм|телега|whatsapp|ватсап|вотсап|viber|вайбер|skype|скайп|instagram|инстаграм|вконтакте)/i;

  function tidy(text) {
    return text
      .replace(/[ \t]+/g, " ")
      .replace(/ ?\n ?/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      // После вырезания ссылки остаётся «тел..» или «Сайт: .» —
      // двойная пунктуация на месте пропуска выглядит как ошибка.
      .replace(/([.,;:!?])\s*([.,;:!?])/g, "$1")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/^[ \t]+|[ \t]+$/gm, "")
      .trim();
  }

  // Аббревиатуры, которые капсом и должны остаться. Список правится
  // руками: дописать сюда сокращение проще, чем объяснять алгоритму,
  // что «НДС» — не крик, а «ПОД» — крик.
  const ABBREVIATIONS = /^(РФ|РБ|РК|ЕС|СНГ|ТВ|УК|ВУ|ИП|ООО|ОАО|ЗАО|ПАО|АО|ЧП|ТСЖ|СНТ|ДНП|ГСК|ЖК|ЖКХ|ТЦ|ТК|ПК|МСК|СПБ|НДС|НДФЛ|СТО|АЗС|ГБО|ДВС|АКПП|МКПП|МРТ|УЗИ|РЖД|МЧС|ВИЧ|ГИБДД|ТС)$/;

  // Строчные слова вместо КАПСА.
  // Берём только кириллицу — латиница в объявлениях почти всегда
  // маркировка товара (USB, HDMI, XBOX), и приводить её к строчным
  // буквам значило бы портить смысл. Кириллический капс — это крик.
  // Первое слово фразы и слово после точки остаются с большой буквы,
  // остальные уходят в строчные: «ПОД КЛЮЧ» → «под ключ».
  function tameCaps(text) {
    let atStart = true;

    return text.replace(/([А-ЯЁ]{2,})|([\s\S])/g, function (match, capsWord, char) {
      if (capsWord) {
        const keep = ABBREVIATIONS.test(capsWord);
        const word = keep
          ? capsWord
          : atStart
            ? capsWord.charAt(0) + capsWord.slice(1).toLowerCase()
            : capsWord.toLowerCase();

        atStart = false;
        return word;
      }

      atStart = /[.!?\n]/.test(char);
      return char;
    });
  }

  function avitoClean(text) {
    const cleaned = text
      .replace(EMOJI, "")
      .replace(SMILIES, "")
      .replace(/[_]+/g, " ")
      .replace(/[()[\]{}]+/g, "")
      .replace(/([!?]){2,}/g, "$1")
      .replace(/\s+([,.;:!?])/g, "$1");

    return tidy(tameCaps(cleaned));
  }

  function avitoCleanTitle(text) {
    // После удаления слова-приманки может остаться висячая пунктуация:
    // «Акция!!! Ремонт» → «!!! Ремонт» → «Ремонт». Её и снимаем.
    return tidy(
      avitoClean(text)
        .replace(BAIT_WORDS, "$1 ")
        .replace(/^[\s,.;:!?—–-]+/, "")
        .replace(/[\s,.;:!?—–-]+$/, "")
    );
  }

  // Возвращает очищенный текст и число вырезанных контактов,
  // чтобы честно сказать пользователю, что именно убрано.
  function stripContacts(text) {
    let removed = 0;

    function cut() {
      removed += 1;
      return " ";
    }

    const cleaned = text
      .replace(LINK, cut)
      .replace(EMAIL, cut)
      .replace(NICKNAME, cut)
      .replace(PHONE, function (match) {
        // Номер — это десять и больше цифр. Счёт вида «12 000 000»
        // или «5 000 ₽» телефоном не считается и остаётся на месте.
        return match.replace(/\D/g, "").length >= 10 ? cut() : match;
      });

    return { text: tidy(cleaned), removed: removed };
  }

  // Служебные слова, которые нельзя оставлять висеть в конце:
  // «доставка по РФ и» — это обрыв, а не заголовок. Слово ищется
  // только целиком: перед ним обязателен пробел или начало строки,
  // иначе «а» в конце слова «Москва» считалась бы союзом.
  const TRAILING_WORDS = /(^|\s)(и|в|во|на|с|со|по|для|от|до|из|к|ко|о|об|при|без|за|под|над|или|а|но|же|ли|не|ни)$/i;

  function cutTail(text) {
    return text.replace(/[\s,;:.!?—-]+$/, "");
  }

  // Заголовок Авито — не более 50 символов. Режем по границе слова,
  // чтобы не осталось обрубка вроде «Ремонт квартир под клю».
  function limitTitle(text, limit) {
    if (text.length <= limit) {
      return text;
    }

    const cut = text.slice(0, limit);
    const lastSpace = cut.lastIndexOf(" ");
    let safe = cutTail(lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut);

    // Снимаем хвостовые служебные слова. Шагов не больше трёх:
    // больше в осмысленном заголовке и не встретится, а бесконечный
    // цикл на странном вводе нам не нужен.
    let guard = 0;

    while (guard < 3 && TRAILING_WORDS.test(safe)) {
      safe = cutTail(safe.replace(TRAILING_WORDS, ""));
      guard++;
    }

    // Если от заголовка не осталось ничего осмысленного, лучше вернуть
    // обрезанный вариант, чем пустую строку.
    return safe.length >= 12 ? safe : cutTail(cut);
  }

  // ---------------------------------------------------------------
  // Сборка текста
  // ---------------------------------------------------------------

  function detailsBlock(data) {
    const lines = [];

    if (data.price) {
      lines.push("Цена: " + data.price);
    }

    if (data.location) {
      lines.push("Город: " + data.location);
    }

    // На Авито контактов в тексте быть не должно: за них блокируют
    // как за лидогенерацию. Ни телефона, ни мессенджеров.
    if (data.contact && !data.avito) {
      lines.push("Контакт: " + data.contact);
    }

    return lines.join("\n");
  }

  // Три структуры и три тона. Ни одна формулировка не выдумывает
  // фактов о товаре: меняется только порядок блоков и манера речи,
  // а всё содержательное берётся из формы.
  const TONES = {
    "pro-business": {
      label: "Деловой",
      variants: [
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d),
            "Свяжитесь для уточнения деталей."
          ];
        },
        function (d) {
          // Если заголовок совпал с названием раздела, не повторяем
          // его дважды: «Услуги: Услуги» выглядит поломкой.
          const headline = d.title === d.categoryLabel
            ? d.title
            : d.categoryLabel + ": " + d.title;

          return [
            headline,
            detailsBlock(d),
            d.description,
            "Готов ответить на вопросы и обсудить условия."
          ];
        },
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d)
          ];
        }
      ]
    },
    "pro-selling": {
      label: "Продающий",
      variants: [
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d),
            "Заинтересовало? Напишите — расскажу подробнее."
          ];
        },
        function (d) {
          return [
            d.title,
            "Вот что важно знать по этому предложению:",
            d.description,
            detailsBlock(d),
            "Отвечу на все вопросы."
          ];
        },
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d),
            "Пишите, если актуально."
          ];
        }
      ]
    },
    "pro-friendly": {
      label: "Дружелюбный",
      variants: [
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d),
            "Буду рад ответить на ваши вопросы."
          ];
        },
        function (d) {
          return [
            "Размещаю объявление: " + d.title,
            d.description,
            detailsBlock(d),
            "Если что-то нужно уточнить — просто напишите."
          ];
        },
        function (d) {
          return [
            d.title,
            d.description,
            detailsBlock(d),
            "Спасибо за внимание к объявлению."
          ];
        }
      ]
    }
  };

  function buildVariants(data) {
    const tone = TONES[data.tone] || TONES["pro-business"];

    return tone.variants.map(function (builder) {
      const blocks = builder(data).filter(function (block) {
        return Boolean(block);
      });

      // Разделяем блоки пустой строкой: читаемый текст и на сайте,
      // и после вставки в поле объявления.
      const text = blocks.join("\n\n");

      // В режиме Авито чистим уже собранный текст — так правила
      // применяются и к тому, что написал пользователь в полях.
      return data.avito ? avitoClean(text) : text;
    });
  }

  // ---------------------------------------------------------------
  // Вывод
  // ---------------------------------------------------------------

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise(function (resolve, reject) {
      const field = document.createElement("textarea");

      field.value = text;
      field.style.position = "fixed";
      field.style.opacity = "0";

      document.body.appendChild(field);
      field.select();

      try {
        document.execCommand("copy") ? resolve() : reject();
      } catch (error) {
        reject(error);
      }

      field.remove();
    });
  }

  function renderVariants(variants, toneLabel, avito) {
    proVariants.textContent = "";

    variants.forEach(function (text, index) {
      const card = document.createElement("article");
      card.className = "variant-card";

      const head = document.createElement("div");
      head.className = "variant-head";

      const name = document.createElement("span");
      name.className = "variant-name";
      name.textContent = "Вариант " + (index + 1) + " · " + toneLabel;

      const count = document.createElement("span");
      count.className = "variant-count";
      count.textContent = text.length + " символов";

      head.appendChild(name);
      head.appendChild(count);

      const body = document.createElement("div");
      body.className = "variant-text";
      body.textContent = text;

      const button = document.createElement("button");
      button.type = "button";
      button.className = "button button-primary variant-copy";
      button.dataset.index = String(index);
      button.textContent = "Копировать этот вариант";

      const status = document.createElement("p");
      status.className = "variant-status";
      status.setAttribute("role", "status");

      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(button);
      card.appendChild(status);

      if (avito) {
        card.classList.add("is-avito");
      }

      proVariants.appendChild(card);
    });
  }

  proVariants.addEventListener("click", function (event) {
    const button = event.target.closest(".variant-copy");

    if (!button) {
      return;
    }

    const card = button.closest(".variant-card");
    const body = card ? card.querySelector(".variant-text") : null;
    const status = card ? card.querySelector(".variant-status") : null;

    if (!body || !status) {
      return;
    }

    copyText(body.textContent).then(
      function () {
        status.textContent = "✓ Вариант скопирован";
      },
      function () {
        status.textContent = "Не удалось скопировать. Выдели текст вручную.";
      }
    );
  });

  // ---------------------------------------------------------------
  // Отправка формы
  // ---------------------------------------------------------------

  form.addEventListener("submit", function (event) {
    // В бесплатном режиме работает generator.js: сюда не вмешиваемся.
    if (modeInput.value !== "pro") {
      return;
    }

    event.preventDefault();

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();

    if (!title || !description) {
      alert("Заполни название и описание объявления.");
      return;
    }

    const avito = avitoInput.checked;

    const data = {
      categoryLabel:
        CATEGORY_LABELS[categoryInput.value] || CATEGORY_LABELS.other,
      title: title,
      description: description,
      price: priceInput.value.trim(),
      location: locationInput.value.trim(),
      tone: styleInput.value,
      contact: contactInput.value.trim(),
      avito: avito
    };

    const notes = [];

    if (avito) {
      let cutCount = 0;

      data.categoryLabel = avitoCleanTitle(data.categoryLabel);

      // Заголовок: сначала чистка, потом проверка, не осталось ли пустоты.
      const titleCut = stripContacts(avitoCleanTitle(title));
      cutCount += titleCut.removed;

      if (titleCut.text) {
        data.title = titleCut.text;
      } else {
        // В заголовке были только запрещённые слова — брать его нельзя.
        // Ставим название раздела: оно всегда нейтрально.
        data.title = data.categoryLabel;
        notes.push(
          "В заголовке остались одни слова-приманки — вместо него взят раздел объявления."
        );
      }

      const limited = limitTitle(data.title, AVITO_TITLE_LIMIT);

      if (limited !== data.title) {
        data.title = limited;
        notes.push(
          "Заголовок обрезан до " + AVITO_TITLE_LIMIT + " знаков — таково требование Авито."
        );
      }

      const descriptionCut = stripContacts(avitoClean(description));
      data.description = descriptionCut.text;
      cutCount += descriptionCut.removed;

      if (cutCount > 0) {
        notes.push(
          "Убрано телефонов, ссылок и адресов: " + cutCount +
          ". На Авито за них блокируют объявление."
        );
      }

      // Мессенджер вырезать по слову нельзя — от фразы останется мусор.
      // Поэтому о таком упоминании честно предупреждаем.
      if (MESSENGER.test(data.title) || MESSENGER.test(data.description)) {
        notes.push(
          "В тексте упомянут мессенджер — на Авито это тоже запрещено, замени формулировку."
        );
      }
    }

    const toneLabel = TONES[data.tone]
      ? TONES[data.tone].label
      : TONES["pro-business"].label;

    const variants = buildVariants(data);

    renderVariants(variants, toneLabel, avito);

    if (emptyState) emptyState.hidden = true;
    if (freeResult) freeResult.hidden = true;
    proResult.hidden = false;

    if (proStatus) {
      proStatus.textContent = notes.length ? notes.join(" ") : "";
    }

    // На узких экранах результат ниже формы — подводим к нему взглядом.
    if (window.innerWidth <= 850) {
      proResult.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  // Стартовое состояние — бесплатный режим, как в разметке.
  setMode("free");

}());
