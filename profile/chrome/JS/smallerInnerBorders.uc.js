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
			root.setAttribute('chromemargin', '2,-1,-1,-1');
		}
	}

	updateChromeMargin();
	window.addEventListener('sizemodechange', updateChromeMargin);
}