// ==UserScript==
// @name			Move Bookmarks Bar
// @description 	Moves the Bookmarks Bar to the top of the Tabs Bar
// @author			Travis
// ==/UserScript==

function moveBookmarksBar() {
	document.getElementById("titlebar").insertBefore(document.getElementById("PersonalToolbar"), document.getElementById("TabsToolbar"));
	// Taking the bar out of the document and putting it back drops the command controller of its Places view when the view
	// already exists (it depends on how fast the start-up is). Without it every stock item of the Favorites context menu is grey.
	try {
		const view = document.getElementById("PlacesToolbar")?._placesView;
		if (view && view._controller && !view.controllers.getControllerCount()) view.controllers.appendController(view._controller);
	} catch (e) {
		console.error("Move Bookmarks Bar: controller", e);
	}
}