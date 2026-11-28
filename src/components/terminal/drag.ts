export function makeDraggable(win: HTMLElement, handle: HTMLElement) {
	handle.addEventListener("mousedown", (event) => {
		if (event.button !== 0) return;

		event.preventDefault();

		const mouseInitialX = event.clientX;
		const mouseInitialY = event.clientY;

		const windowInitialX = win.style.left ? parseInt(win.style.left) : 0;
		const windowInitialY = win.style.top ? parseInt(win.style.top) : 0;

		function moveWindow(event: MouseEvent) {
			let x = windowInitialX + event.clientX - mouseInitialX;
			let y = windowInitialY + event.clientY - mouseInitialY;

			win.style.left = `${x}px`;
			win.style.top = `${y}px`;

			const rect = win.getBoundingClientRect();
			const viewportWidth = document.documentElement.clientWidth;
			const viewportHeight = document.documentElement.clientHeight;

			if (rect.right > viewportWidth) x -= rect.right - viewportWidth;
			if (rect.left < 0) x -= rect.left;
			if (rect.bottom > viewportHeight) y -= rect.bottom - viewportHeight;
			if (rect.top < 0) y -= rect.top;

			win.style.left = `${x}px`;
			win.style.top = `${y}px`;
		}

		document.addEventListener("mousemove", moveWindow);
		document.addEventListener(
			"mouseup",
			() => document.removeEventListener("mousemove", moveWindow),
			{
				once: true,
			},
		);
	});
}
