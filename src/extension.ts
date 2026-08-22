// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import * as fs from 'fs';

let statusBarItem: vscode.StatusBarItem;
let channel: vscode.OutputChannel;
let fsWatchers: { [key: string]: fs.FSWatcher } = {};

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
	// Let's create an output channel to log our stuff
	channel = vscode.window.createOutputChannel('FileTail');

	// The command has been defined in the package.json file
	// Now provide the implementation of the command with registerCommand
	// The commandId parameter must match the command field in package.json
	const disposable = vscode.commands.registerCommand('filetail.toggle', toggleStatusBarItem);
	context.subscriptions.push(disposable);

	// Add UI elements
	statusBarItem = vscode.window.createStatusBarItem(
		vscode.StatusBarAlignment.Right,
		50
	);
	statusBarItem.command = "filetail.toggle";
	updateStatusBarItem(vscode.window.activeTextEditor);

	// Register events
	vscode.window.onDidChangeActiveTextEditor(updateStatusBarItem);

}

// This method is called when your extension is deactivated
export function deactivate() { }

/**
 * Enables or disables watching the file of the current editor
 */
function toggleStatusBarItem() {
	if (!vscode.window.activeTextEditor) { return; }

	const activeEditor = vscode.window.activeTextEditor;
	const enabled = activeEditor.document.uri.fsPath in fsWatchers;
	if (enabled) {
		channel.appendLine(`Stop watching ${activeEditor.document.uri.fsPath}`);
		const fsWatcher = fsWatchers[activeEditor.document.uri.fsPath];
		delete fsWatchers[activeEditor.document.uri.fsPath];
		fsWatcher.close();
	}
	else {
		channel.appendLine(`Start watching ${activeEditor.document.uri.fsPath}`);
		const fsWatcher = fs.watch(activeEditor.document.uri.fsPath, "utf-8", async (eventType : string) => {
			if (eventType === 'change') {
				const currentEditor = vscode.window.activeTextEditor;
				if (!currentEditor) { return; }
				if (currentEditor.document.uri.fsPath !== activeEditor.document.uri.fsPath) { return; }
				const lastLine = currentEditor.document.lineCount - 1;
				const atEnd = currentEditor.selection.active.line === lastLine;
				const visibleRanges = currentEditor.visibleRanges;
				const isScrollbarAtEnd = visibleRanges.some(range => range.end.line === lastLine);
				await vscode.commands.executeCommand('workbench.action.files.revert');
				if (atEnd && isScrollbarAtEnd) {
					scrollToEnd(currentEditor);
				}
			}
		});
		fsWatchers[activeEditor.document.uri.fsPath] = fsWatcher;
		scrollToEnd(activeEditor);
	}
	updateStatusBarItem(activeEditor);

	function scrollToEnd(currentEditor: vscode.TextEditor) {
		const lastLine = currentEditor.document.lineCount - 1;
		const position = new vscode.Position(
			lastLine,
			currentEditor.selection.start.character
		);
		currentEditor.selection = new vscode.Selection(position, position);
		currentEditor.revealRange(
			new vscode.Range(position, position),
			vscode.TextEditorRevealType.Default
		);
	}
}

/**
 * Updates the visibility and text of the status bar item
 */
function updateStatusBarItem(activeEditor: vscode.TextEditor | undefined) {
	if (activeEditor && activeEditor.document.uri.scheme === "file") {
		const enabled = activeEditor.document.uri.fsPath in fsWatchers;
		statusBarItem.text = (enabled ? "$(check)" : "$(x)") + " FileTail";
		statusBarItem.show();
	}
	else {
		statusBarItem.hide();
	}
}
