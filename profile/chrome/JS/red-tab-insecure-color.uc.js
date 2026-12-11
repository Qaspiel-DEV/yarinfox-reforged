(function() {
    const insecureClasses = [
        "notSecure", 
        "mixedActiveContent", 
        "httpsOnlyErrorPage", 
        "weakCipher", 
        "mixedDisplayContent", 
        "mixedDisplayContentLoadedActiveBlocked", 
        "certUserOverridden", 
        "certErrorPage",
        "unknownIdentity"
    ];

    // The browser's own pages (about:, chrome:, resource:) are never insecure. While one of them is opening (the custom New Tab page, for one) the
    // identity box passes through a "not secure" state for a moment, which used to flash the address bar and the tab red.
    const internalPage = () => {
        try {
            const b = gBrowser.selectedBrowser;
            return [b.currentURI, b.documentURI].some(u => u && /^(about|chrome|resource|moz-extension)$/.test(u.scheme));
        } catch (e) { return false; }
    };
    function updateCurrentTab() {
        let tab = gBrowser.selectedTab;
        if (internalPage()) {
            tab.removeAttribute("user-security-state");
            return;
        }
        let identityBox = document.getElementById("identity-box");
        
        let isInsecure = insecureClasses.some(cls => identityBox.classList.contains(cls));

        if (isInsecure && identityBox.getAttribute("pageproxystate") === "valid") {
            tab.setAttribute("user-security-state", "insecure");
        } else {
            if (identityBox.classList.contains("verifiedDomain") || 
                identityBox.classList.contains("verifiedIdentity")) {
                tab.removeAttribute("user-security-state");
            }
        }
    }

    window.addEventListener("LocationChange", updateCurrentTab);
    window.addEventListener("TabSelect", updateCurrentTab);
    
    const observer = new MutationObserver(updateCurrentTab);
    const config = { attributes: true, attributeFilter: ['class'] };
    
    window.addEventListener("load", () => {
        const target = document.getElementById("identity-box");
        if (target) observer.observe(target, config);
    }, { once: true });

})();
