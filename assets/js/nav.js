"use strict";

/* =========================================================
   LIFE TOOLS — меню в шапке и текущий год в подвале
   Один общий файл на все четыре страницы.

   Всё завёрнуто в функцию, поэтому файл ничего не объявляет
   в глобальной области видимости: его можно подключать
   вместе со скриптами инструментов, не боясь совпадения имён.
   ========================================================= */

(function () {
  const toggle = document.getElementById("menuToggle");
  const navigation = document.getElementById("navigation");

  /* ---------- Мобильное меню ---------- */

  if (toggle && navigation) {
    function closeMenu() {
      navigation.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Открыть меню");
    }

    toggle.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("open");

      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
    });

    // переход по ссылке закрывает панель, чтобы она не осталась висеть
    navigation.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    // Esc закрывает меню
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && navigation.classList.contains("open")) {
        closeMenu();
        toggle.focus();
      }
    });

    // вернулись к широкому экрану — снимаем мобильное состояние
    window.addEventListener("resize", () => {
      if (window.innerWidth > 700 && navigation.classList.contains("open")) {
        closeMenu();
      }
    });
  }

  /* ---------- Текущий год в подвале ---------- */

  const yearElement = document.getElementById("currentYear");

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }
})();
