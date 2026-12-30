import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { RazorDocumentFormatter } from "./formatter";

// 命令文档单条类型定义
interface CommandDocItem {
    name: string;
    signature: string;
    description: string;
    params: Array<{
        name: string;
        type: string;
        desc: string;
    }>;
}

export function activate(context: vscode.ExtensionContext) {
    // ========== 1、加载命令文档到内存缓存 ==========
    const commandDocMap = new Map<string, CommandDocItem>();
    try {
        const docPath = context.asAbsolutePath(path.join("assets", "docs", "commands-doc.json"));
        const raw = fs.readFileSync(docPath, "utf8");
        const list: CommandDocItem[] = JSON.parse(raw);
        for (const item of list) {
            commandDocMap.set(item.name, item);
        }
    } catch (err) {
        // 文件读取/解析出错，不抛异常，map保持为空，hover直接返回null
        console.warn("OutlandsScriptForge: failed to load commands‑doc.json", err);
    }

    // ========== 原有格式化器 ==========
    const formatter = vscode.languages.registerDocumentFormattingEditProvider(
        "uorazor",
        new RazorDocumentFormatter()
    );
    context.subscriptions.push(formatter);

    // ========== 自定义折叠提供者 ==========
    const foldingProvider = new UORazorFoldingRangeProvider();
    const foldingDisposable = vscode.languages.registerFoldingRangeProvider(
        { language: 'uorazor' },
        foldingProvider
    );
    context.subscriptions.push(foldingDisposable);

    // ========== 新增Hover提供者 ==========
    const hoverProvider = new UORazorHoverProvider(commandDocMap);
    const hoverDisposable = vscode.languages.registerHoverProvider(
        { language: 'uorazor' },
        hoverProvider
    );
    context.subscriptions.push(hoverDisposable);
}

export function deactivate() { }

// 折叠范围提供者
class UORazorFoldingRangeProvider implements vscode.FoldingRangeProvider {
    private readonly startRegex = /^\s*\b(if|while|for|foreach)\b/i;
    private readonly endRegex = /^\s*\b(endif|endwhile|endfor)\b/i;

    provideFoldingRanges(document: vscode.TextDocument): vscode.ProviderResult<vscode.FoldingRange[]> {
        const ranges: vscode.FoldingRange[] = [];
        const stack: number[] = [];
        const lineCount = document.lineCount;

        for (let lineIdx = 0; lineIdx < lineCount; lineIdx++) {
            const lineText = document.lineAt(lineIdx).text;

            const startMatch = this.startRegex.exec(lineText);
            if (startMatch) {
                stack.push(lineIdx);
                continue;
            }

            const endMatch = this.endRegex.exec(lineText);
            if (endMatch) {
                const startLine = stack.pop();
                if (startLine !== undefined) {
                    ranges.push(new vscode.FoldingRange(
                        startLine,
                        lineIdx - 1,
                        vscode.FoldingRangeKind.Region
                    ));
                }
            }
        }
        return ranges;
    }
}

// Hover悬浮提供者
class UORazorHoverProvider implements vscode.HoverProvider {
    constructor(private readonly commandMap: Map<string, CommandDocItem>) { }

    provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        _token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.Hover | null> {
        // 获取光标所在单词范围
        const wordRange = document.getWordRangeAtPosition(position, /cmd\.\w+/);
        if (!wordRange) {
            return null;
        }
        const word = document.getText(wordRange);
        const docItem = this.commandMap.get(word);
        if (!docItem) {
            return null;
        }

        // 组装Markdown悬浮内容
        const mdContent: string[] = [];
        mdContent.push(`**${docItem.signature}**`);
        mdContent.push("");
        mdContent.push(docItem.description);
        mdContent.push("");
        if (docItem.params.length > 0) {
            mdContent.push("**Parameters:**");
            for (const p of docItem.params) {
                mdContent.push(`- \`${p.name}\` (${p.type}) — ${p.desc}`);
            }
        }

        const markdown = new vscode.MarkdownString(mdContent.join("\n"));
        return new vscode.Hover(markdown, wordRange);
    }
}
