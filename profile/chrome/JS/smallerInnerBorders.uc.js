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
			// Every side uses the system default frame, so the top edge can be grabbed to resize (and snapped windows reach it) like the sides.
			// _misc.css matches this value for the layout rules.
			root.setAttribute('chromemargin', '-1,-1,-1,-1');
		}
	}

	updateChromeMargin();
	window.addEventListener('sizemodechange', updateChromeMargin);
}