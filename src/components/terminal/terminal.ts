import { getObjAtPath, tryGetCommandPath } from "./commands/jsh";
import { envVars, getCurrentDir, setCurrentDir } from "./data";
import { isFocused } from "./focus";

type Session = {
	window: HTMLElement;
	output: HTMLElement;
	input: HTMLElement;
	prompt: HTMLElement;
	typed: HTMLElement;
	caret: HTMLElement;
	title: HTMLElement;
	cwd: string;
	history: string[];
	historyIndex: number;
};

const sessions: Session[] = [];

export let terminal = document.querySelector<HTMLElement>("[data-term-output]")!;

export function registerSession(win: HTMLElement) {
	const find = (attr: string) => win.querySelector<HTMLElement>(`[data-term-${attr}]`)!;

	sessions.push({
		window: win,
		output: find("output"),
		input: find("input"),
		prompt: find("prompt"),
		typed: find("typed"),
		caret: find("caret"),
		title: find("title"),
		cwd: "/home/autumn",
		history: [""],
		historyIndex: 0,
	});
}

export function printTermLine(text: string) {
	const pre = document.createElement("pre");
	pre.textContent = text;
	terminal.appendChild(pre);
	terminal.scrollTop = terminal.scrollHeight;
}

/**
 * only use this one if you're sure
 */
export function printRawHTML(html: string) {
	const div = document.createElement("div");
	div.innerHTML = html;
	terminal.appendChild(div);
}

export function printImage(src: string) {
	const img = document.createElement("img");
	img.src = src;
	img.style.maxWidth = "16rem";
	terminal.appendChild(img);
}

function getPrompt() {
	return `[${envVars.USER}@${envVars.hostname} ${getDirForPrompt()}]$`;
}

function getDirForPrompt() {
	if (getCurrentDir() === "/home/autumn") return "~";
	if (getCurrentDir() === "/") return "/";

	const parts = getCurrentDir().split("/");
	return parts[parts.length - 1];
}

function getWindowTitle() {
	return `${envVars.USER}@${envVars.hostname}:${getDirForTitle()}`;
}

function getDirForTitle() {
	let currentDir = getCurrentDir();
	if (currentDir.startsWith("/home/autumn")) currentDir = currentDir.replace("/home/autumn", "~");
	if (currentDir === "/") return "/";

	return currentDir;
}

async function tryRunCommand(command: string) {
	command = command.replace(/\$([a-zA-Z_?]+)/g, (_, key) => envVars[key] || "");
	const [cmdEnvVars, cmd, ...args] = parseCommand(command);

	const commandEnvVars = {
		...envVars,
		...(cmdEnvVars as Record<string, string>),
	};

	const path = tryGetCommandPath(commandEnvVars, cmd as string);

	if (!path) {
		printTermLine(`bash: ${cmd}: command not found.\nRun 'help' for a list of available commands.`);

		return 127;
	}

	const obj = getObjAtPath(path);
	if (typeof obj === "function") {
		return await obj(commandEnvVars, ...(args as string[]));
	} else if (typeof obj === "string") {
		await runScript(obj);
		return 0;
	}

	return 1; // should never reach here
}

function parseCommand(command: string) {
	// parse out env vars being set at the start (eg. VAR=value TEST=123 command arg1 arg2)
	const envVars = {} as Record<string, string>;
	const parts = command.split(" "); // todo handle quotes

	for (let i = 0; i < parts.length; i++) {
		const [key, value] = parts[i].split("=");
		if (key && value) {
			envVars[key] = value;
		} else {
			break;
		}
	}

	const cmd = parts[Object.keys(envVars).length];
	const args = parts.slice(Object.keys(envVars).length + 1);

	return [envVars, cmd, ...args];
}

async function parseLine(line: string) {
	if (line.trim() === "") return;
	let commands = line.split("&&");

	for (let i = 0; i < commands.length; i++) {
		let result = await tryRunCommand(commands[i].trim());
		envVars["?"] = result.toString();
		if (result !== 0) return;
	}
}

let commandQueue = Promise.resolve();

function onEnterKey(session: Session, command: string) {
	session.input.style.display = "none";

	commandQueue = commandQueue.then(async () => {
		terminal = session.output;
		setCurrentDir(session.cwd);

		printTermLine(`${getPrompt()} ${command}`);

		if (command.trim() !== "") {
			await parseLine(command);
		}

		session.cwd = getCurrentDir();
		session.prompt.innerText = getPrompt();
		session.title.innerText = getWindowTitle();
		terminal.scrollTop = terminal.scrollHeight;

		session.typed.textContent = "";
		session.caret.style.opacity = "1";
		session.input.style.display = "block";
	});
}

function onKeyPressed(event: KeyboardEvent) {
	const session = sessions.find((s) => isFocused(s.window));
	if (!session) return;

	if (["Enter", "Backspace", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
		event.preventDefault();
	}

	const { typed, history } = session;
	if (event.key === "Enter") {
		if (typed.textContent) {
			history.unshift(typed.textContent);
			session.historyIndex = 0;
			history[0] = "";
		}
		onEnterKey(session, typed.textContent!);
	} else if (event.key === "Backspace") {
		if (event.ctrlKey) {
			// if ctrl + backspace, delete the whole word
			typed.textContent = typed.textContent!.replace(/\S+\s*$/, "");
		} else {
			typed.textContent = typed.textContent!.slice(0, -1);
		}
	} else {
		if (event.key.length === 1 && event.key.charCodeAt(0) >= 32) {
			typed.textContent += event.key;
			history[0] = typed.textContent!;
		}
	}

	if (event.key === "ArrowUp") {
		if (session.historyIndex < history.length - 1) {
			session.historyIndex++;
			typed.textContent = history[session.historyIndex];
		}
	} else if (event.key === "ArrowDown") {
		if (session.historyIndex > 0) {
			session.historyIndex--;
			typed.textContent = history[session.historyIndex];
		}
	}

	session.caret.style.opacity = "1";
}

document.addEventListener("keydown", onKeyPressed);

async function runScript(script: string) {
	const lines = script.split("\n");

	for (let i = 0; i < lines.length; i++) {
		await parseLine(lines[i]);
	}
}
