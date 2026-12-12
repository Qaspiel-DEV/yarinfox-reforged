// ==UserScript==
// @name			Move Bookmarks Bar
// @description 	Moves the Bookmarks Bar to the top of the Tabs Bar
// @author			Travis
// ==/UserScript==

function moveBookmarksBar() {
	document.getElementById("titlebar").insertBefore(document.getElementById("PersonalToolbar"), document.getElementById("TabsToolbar"));
	// Taking the bar out of the document and putting it back breaks the Places view it already has (how fast the start-up is decides
	// whether the view exists by now): its command controller is gone, so the Favorites context menu opens greyed out or does nothing.
	// Build the view again in the new place, as Firefox does itself when the bar is moved in Customize mode.
	try {
		const elt = document.getElementById("PlacesToolbar");
		if (elt && elt._placesView) {
			PlacesToolbarHelper.customizeStart();
			PlacesToolbarHelper.customizeDone();
		}
	} catch (e) {
		console.error("Move Bookmarks Bar: view", e);
	}
}