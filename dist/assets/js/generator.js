"use strict";

// LIFE TOOLS — Advertisement Generator

const form = document.getElementById("adForm");

const categoryInput = document.getElementById("category");
const titleInput = document.getElementById("title");
const descriptionInput = document.getElementById("description");
const priceInput = document.getElementById("price");
const locationInput = document.getElementById("location");
const styleInput = document.getElementById("style");
const contactInput = document.getElementById("contact");

const emptyState = document.getElementById("emptyState");
const resultContent = document.getElementById("resultContent");
const generatedText = document.getElementById("generatedText");
const characterCount = document.getElementById("characterCount");

const copyButton = document.getElementById("copyButton");
const copyButtonText = document.getElementById("copyButtonText");
const copyStatus = document.getElementById("copyStatus");

const yearElement = document.getElementById("currentYear");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

// Category names

const categories = {
  service: "Услуги",
  product: "Товары",
  car: "Автомобили",
  property: "Недвижимость",
  job: "Работа",
  other: "Объявление"
};

// Generate text

function createAdvertisement(data) {
  const {
    category,
    title,
    description,
    price,
    location,
    style,
    contact
  } = data;

  let result = "";

  // Heading
  if (style === "professional") {
    result += `${title.toUpperCase()}\n\n`;
    result += `${categories[category]}\n\n`;
    result += `${description}\n`;
  }

  if (style === "friendly") {
    result += `✨ ${title}\n\n`;
    result += `Ищете ${title.toLowerCase()}?\n\n`;
    result += `${description}\n`;
  }

  if (style === "short") {
    result += `${title}\n\n`;
    result += `${description}\n`;
  }

  // Price
  if (price) {
    result += `\n💰 Цена: ${price}\n`;
  }

  // Location
  if (location) {
    result += `📍 Местоположение: ${location}\n`;
  }

  // Contact
  if (contact) {
    result += `\n📞 Контакты: ${contact}\n`;
  }

  // Final call to action
  if (style === "professional") {
    result += "\nСвяжитесь со мной, чтобы узнать подробности.";
  }

  if (style === "friendly") {
    result += "\nБуду рад ответить на ваши вопросы! 😊";
  }

  if (style === "short") {
    result += "\nПишите для получения подробностей.";
  }

  return result.trim();
}

// Handle form submission

if (form) {
  form.addEventListener("submit", (event) => {
    // В режиме PRO форму обрабатывает assets/js/generator-pro.js.
    // Здесь мы просто уходим с дороги: бесплатный текст не должен
    // появиться поверх PRO-вариантов.
    const modeField = document.getElementById("generatorMode");

    if (modeField && modeField.value === "pro") {
      return;
    }

    event.preventDefault();

    const data = {
      category: categoryInput.value,
      title: titleInput.value.trim(),
      description: descriptionInput.value.trim(),
      price: priceInput.value.trim(),
      location: locationInput.value.trim(),
      style: styleInput.value,
      contact: contactInput.value.trim()
    };

    // Validation
    if (!data.title || !data.description) {
      alert("Заполни название и описание объявления.");
      return;
    }

    // Create result
    const advertisement = createAdvertisement(data);

    // Display result safely
    generatedText.textContent = advertisement;

    characterCount.textContent =
      `${advertisement.length} символов`;

    emptyState.hidden = true;
    resultContent.hidden = false;

    copyStatus.textContent = "";
    copyButtonText.textContent = "Копировать текст";

    // Show result on small screens
    if (window.innerWidth <= 850) {
      resultContent.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }
  });
}

// Copy generated advertisement

async function copyAdvertisement() {
  const text = generatedText.textContent;

  if (!text.trim()) {
    copyStatus.textContent = "Сначала создай объявление.";
    return;
  }

  try {
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = "✓ Текст успешно скопирован!";
  } catch (error) {
    // Fallback for browsers without Clipboard API
    const temporaryField = document.createElement("textarea");

    temporaryField.value = text;
    temporaryField.style.position = "fixed";
    temporaryField.style.opacity = "0";

    document.body.appendChild(temporaryField);
    temporaryField.select();

    try {
      const copied = document.execCommand("copy");

      copyStatus.textContent = copied
        ? "✓ Текст успешно скопирован!"
        : "Не удалось скопировать. Выдели текст вручную.";
    } catch (fallbackError) {
      copyStatus.textContent =
        "Не удалось скопировать. Выдели текст вручную.";
    }

    temporaryField.remove();
  }
}

if (copyButton) {
  copyButton.addEventListener("click", copyAdvertisement);
}
