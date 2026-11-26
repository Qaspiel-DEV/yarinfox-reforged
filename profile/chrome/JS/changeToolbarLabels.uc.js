// ==UserScript==
// @name			Change Toolbar Labels
// @description 	Changes the label of Toolbar Buttons
// @author			Travis
// @include			main
// ==/UserScript==

var { CustomizableUI } = ChromeUtils.importESModule("resource:///modules/CustomizableUI.sys.mjs");

function makeToolbarButtonMovable(widgetId) {
	const button = document.getElementById(widgetId);

	if (!button) {
		return;
	}

	button.setAttribute("removable", "true");
	button.setAttribute("cui-areatype", "toolbar");
	button.classList.add("chromeclass-toolbar-additional");

}

const TabToolbarCustomization = document.getElementById("TabsToolbar-customization-target");
const movableToolbarButtons = ["library-button", "PanelUI-button", "unified-extensions-button"];
const movableButtonPref = "rinfox.toolbarButtonPlacements";

function saveMovableToolbarButtonPlacements() {
	const placements = {};

	for (const widgetId of movableToolbarButtons) {
		const button = document.getElementById(widgetId);
		const item = button?.parentElement?.localName === "toolbarpaletteitem"
			? button.parentElement
			: button;
		const parent = item?.parentElement;

		if (parent?.id) {
			placements[widgetId] = {
				parentId: parent.id,
				position: Array.prototype.indexOf.call(parent.children, item),
			};
		}
	}

	Services.prefs.setStringPref(movableButtonPref, JSON.stringify(placements));
}

function restoreMovableToolbarButtonPlacement(widgetId) {
	const placements = JSON.parse(Services.prefs.getStringPref(movableButtonPref, "{}"));
	const placement = placements[widgetId];
	const button = document.getElementById(widgetId);
	const parent = placement && document.getElementById(placement.parentId);

	if (!button || !parent) {
		return;
	}

	button.remove();
	const referenceNode = parent.children[placement.position] || null;
	parent.insertBefore(button, referenceNode);
}

window.addEventListener("customizationchange", saveMovableToolbarButtonPlacements);
window.addEventListener("aftercustomization", () => {
	for (const widgetId of movableToolbarButtons) {
		restoreMovableToolbarButtonPlacement(widgetId);
	}
});

function changeLibraryButtonText() {
	try {
		makeToolbarButtonMovable("library-button");
		restoreMovableToolbarButtonPlacement("library-button");
		const LibraryButtonLabel = document.querySelector("#library-button label.toolbarbutton-text");

		LibraryButtonLabel.setAttribute("value", "Favorites");
	} catch(error) {
		console.log("Can't rename ToolbarButton.");
	}
};

function changeFirefoxButtonText() {
	try {
		const PanelUIButton = document.getElementById("PanelUI-button");
		const PanelUIButtonLabel = document.querySelector("#PanelUI-menu-button label.toolbarbutton-text");

		makeToolbarButtonMovable("PanelUI-button");
		if (PanelUIButton.parentNode !== TabToolbarCustomization) {
			TabToolbarCustomization.appendChild(PanelUIButton);
		}
		restoreMovableToolbarButtonPlacement("PanelUI-button");
		PanelUIButtonLabel.setAttribute("value", "Options");
	} catch(error) {
		console.log("Can't rename ToolbarButton.");
	}
};

function changeUnifiedExtensionsText() {
	try {
		const UnifiedExtensionsButtonLabel = document.querySelector("#unified-extensions-button label.toolbarbutton-text");

		makeToolbarButtonMovable("unified-extensions-button");
		restoreMovableToolbarButtonPlacement("unified-extensions-button");
		UnifiedExtensionsButtonLabel.setAttribute("value", "Add-ons");
	} catch(error) {
		console.log("Can't rename ToolbarButton.");
	}
};

function moveOverflowButtonToTabsToolbar() {
	try {
		const OverflowButton = document.getElementById("nav-bar-overflow-button");

		OverflowButton.setAttribute("removable", "false");
		OverflowButton.setAttribute("skipintoolbarset", "true");
		if (OverflowButton.parentNode !== TabToolbarCustomization) {
			TabToolbarCustomization.appendChild(OverflowButton);
		}

		const NavigationToolbar = document.getElementById("nav-bar");
		const updateOverflowButtonVisibility = () => {
			OverflowButton.hidden = !NavigationToolbar.matches(
				"[overflowing], [nonemptyoverflow], [customizing]"
			);
		};
		const overflowObserver = new MutationObserver(updateOverflowButtonVisibility);

		overflowObserver.observe(NavigationToolbar, {
			attributes: true,
			attributeFilter: ["overflowing", "nonemptyoverflow", "customizing"],
		});
		updateOverflowButtonVisibility();
		window.addEventListener("unload", () => overflowObserver.disconnect(), { once: true });
	} catch(error) {
		console.log("Can't move Overflow ToolbarButton.");
	}
};

async function changeSearchBarPlaceholder(attempt = 0) {
	try {
		const searchBarPlaceHolder = document.querySelector(".searchbar-textbox");
		// Like IE8: the text is the name of the default engine; the icon follows the engine,
		// with Google using the Gplex Extended "Late 2009-Early 2010" favicon and Bing the orange "b" of 2010
		const defaultEngine = await Services.search.getDefault();
		searchBarPlaceHolder.setAttribute("placeholder", defaultEngine.name);
		const retroIcons = {
			"Google": "chrome://userchrome/content/images/google-2010-tile.ico",
			"Bing": "chrome://userchrome/content/images/bing-2010.ico",
		};
		let iconURL;
		if (retroIcons[defaultEngine.name]) {
			iconURL = retroIcons[defaultEngine.name];
		} else {
			iconURL = await defaultEngine.getIconURL(16);
		}
		if (iconURL) {
			document.documentElement.style.setProperty("--dynamic-search-icon", `url("${iconURL}")`);
		} else {
			document.documentElement.style.removeProperty("--dynamic-search-icon");
			// The engine's icon is still being loaded (new engine, or just after start-up): look again shortly
			// instead of leaving the plain grey search icon until the search box is entered again.
			if (attempt < 6) setTimeout(() => changeSearchBarPlaceholder(attempt + 1), 500 * (attempt + 1));
		}
	} catch(error) {
		console.error("Can't update SearchBar placeholder or icon.", error);
	}
}

window.rinfoxRefreshSearchIcon = () => changeSearchBarPlaceholder();

const searchEngineObserver = {
	observe(subject, topic, data) {
		if (topic !== "browser-search-engine-modified") return;
		if (data === "engine-default") {
			changeSearchBarPlaceholder();
		} else if (data === "engine-changed" && subject && subject.name === Services.search.defaultEngine?.name) {
			// e.g. the default engine's icon has just finished loading
			changeSearchBarPlaceholder();
		}
	},
};

Services.obs.addObserver(searchEngineObserver, "browser-search-engine-modified");
window.addEventListener("unload", () => {
	Services.obs.removeObserver(searchEngineObserver, "browser-search-engine-modified");
}, { once: true });