function checkSmallBorderHackStatus() {
    try {
        return Services.prefs.getBoolPref("RinFox.Option.SmallerInnerBordersHack");
    } catch (error) {
        return false;
    }
}

const isSmallBorderBool = checkSmallBorderHackStatus();

function applySmallBorderHack() {
	if (!isSmallBorderBool) {
		return;
	}

	const root = document.documentElement;

	function updateChromeMargin() {
		if (root.getAttribute('sizemode') === 'maximized') {
			root.removeAttribute('chromemargin');
		} else {
			// Only the top margin is set (-1 leaves a side or the bottom as the normal frame). Setting 2 on every side made the visible frame stick 2px outside the
			// window rectangle, so those edges could not be grabbed to resize and clicks fell through to the windows behind. The top is what makes the glass
			// area draggable like IE8's; the layout is the same as before.
			// The 2px of top frame sit above the window rectangle, so a window snapped (or placed) against the top of the work area has its top edge 2px
			// below the screen edge: the mouse at the very top lands on the desktop and cannot grab the edge. In that case the top margin is dropped to 0 so
			// nothing sticks out; _misc.css treats both values the same.
			const top = window.screenY <= screen.availTop + 4 && window.outerHeight >= screen.availHeight - 12 ? '0' : '2';
			const value = top + ',-1,-1,-1';
			if (root.getAttribute('chromemargin') !== value) root.setAttribute('chromemargin', value);
		}
	}

	updateChromeMargin();
	window.addEventListener('sizemodechange', updateChromeMargin);
	window.addEventListener('resize', updateChromeMargin);
}