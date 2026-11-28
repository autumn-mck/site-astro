let topZIndex = 1;

export function focusWindow(win: HTMLElement) {
	for (const other of document.querySelectorAll<HTMLElement>("[data-window]")) {
		other.classList.toggle("focused", other === win);
	}
	win.style.zIndex = String(++topZIndex);
}

export function isFocused(win: HTMLElement) {
	return win.classList.contains("focused");
}

document.addEventListener("mousedown", (event) => {
	const win = (event.target as Element).closest<HTMLElement>("[data-window]");
	if (win) focusWindow(win);
});
