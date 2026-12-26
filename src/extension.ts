import * as vscode from 'vscode';
import {RazorDocumentFormatter} from "./formatter";

export function activate(context: vscode.ExtensionContext) {
    const formatter = vscode.languages.registerDocumentFormattingEditProvider(
        "uorazor",
        new RazorDocumentFormatter()
    );
    context.subscriptions.push(formatter);
}

export function deactivate(){}
