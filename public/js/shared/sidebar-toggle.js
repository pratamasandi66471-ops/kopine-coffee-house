(function () {
    var DESKTOP_QUERY = "(min-width: 992px)";

    function safeGet(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            return null;
        }
    }

    function safeSet(key, value) {
        try {
            window.localStorage.setItem(key, value);
        } catch (error) {
            /* ignore storage failures */
        }
    }

    function initSidebar(layout) {
        var sidebar = layout.querySelector(".dashboard-sidebar");
        var toggleButtons = layout.querySelectorAll(".sidebar-toggle-btn");
        var closeButtons = layout.querySelectorAll(".sidebar-close-btn");
        var overlay = layout.querySelector(".sidebar-overlay");

        if (!sidebar || !toggleButtons.length) {
            return;
        }

        var storageKey = layout.dataset.sidebarKey || "dashboard-sidebar-state";
        var media = window.matchMedia(DESKTOP_QUERY);

        function isDesktop() {
            return media.matches;
        }

        function isExpanded() {
            if (isDesktop()) {
                return !layout.classList.contains("sidebar-collapsed");
            }

            return layout.classList.contains("sidebar-open");
        }

        function updateAria() {
            var expanded = String(isExpanded());
            toggleButtons.forEach(function (button) {
                button.setAttribute("aria-expanded", expanded);
            });
        }

        function closeMobileSidebar() {
            layout.classList.remove("sidebar-open");
            updateAria();
        }

        function applyDesktopPreference() {
            var saved = safeGet(storageKey);

            if (saved === "collapsed") {
                layout.classList.add("sidebar-collapsed");
            } else {
                layout.classList.remove("sidebar-collapsed");
            }

            layout.classList.remove("sidebar-open");
            updateAria();
        }

        function handleToggleClick() {
            if (isDesktop()) {
                var willCollapse = !layout.classList.contains("sidebar-collapsed");
                layout.classList.toggle("sidebar-collapsed", willCollapse);
                safeSet(storageKey, willCollapse ? "collapsed" : "expanded");
                updateAria();
                return;
            }

            var willOpen = !layout.classList.contains("sidebar-open");
            layout.classList.toggle("sidebar-open", willOpen);
            updateAria();
        }

        toggleButtons.forEach(function (button) {
            button.addEventListener("click", handleToggleClick);
        });

        closeButtons.forEach(function (button) {
            button.addEventListener("click", closeMobileSidebar);
        });

        if (overlay) {
            overlay.addEventListener("click", closeMobileSidebar);
        }

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape" && !isDesktop()) {
                closeMobileSidebar();
            }
        });

        function handleViewportChange() {
            if (isDesktop()) {
                applyDesktopPreference();
                return;
            }

            layout.classList.remove("sidebar-collapsed");
            closeMobileSidebar();
        }

        if (typeof media.addEventListener === "function") {
            media.addEventListener("change", handleViewportChange);
        } else if (typeof media.addListener === "function") {
            media.addListener(handleViewportChange);
        }

        if (isDesktop()) {
            applyDesktopPreference();
        } else {
            closeMobileSidebar();
        }
    }

    document.querySelectorAll(".dashboard-layout").forEach(initSidebar);
})();
