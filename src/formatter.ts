import * as vscode from 'vscode';
function addOperatorSpaces(code: string): string {
    const pattern = /('.*?'|".*?")|(==|!=|<=|>=|=|<|>)/gs;
    const result = code.replace(pattern, (m, g1, g2) => {
        if(g1 !== undefined) return g1;
        return ` ${g2} `;
    });
    return result.replace(/\s+/g, " ").trim();
}
export function formatRazorScript(text:string):string{
    const lines = text.split(/\r?\n/);
    const output:string[] = [];
    let indentLevel = 0;
    const INDENT = "    ";
    // 修正：没有 endforeach，for / foreach 统一用 endfor
    const controlEnd = new Set(["endif","endwhile","endfor"]);
    const controlStart = new Set(["if","while","for","foreach"]);
    for(const raw of lines){
        const noTrail = raw.replace(/\s+$/, "");
        const stripped = noTrail.trim();
        if(stripped.length ===0){
            output.push("");
            continue;
        }
        if(stripped.startsWith("#") || stripped.startsWith("//")){
            output.push(INDENT.repeat(indentLevel)+stripped);
            continue;
        }
        let codePart = stripped;
        let inlineComment = "";
        const commentPos = stripped.indexOf("//");
        if(commentPos !== -1){
            codePart = stripped.substring(0,commentPos).trim();
            inlineComment = stripped.substring(commentPos);
        }
        codePart = addOperatorSpaces(codePart);
        const tokens = codePart.split(/\s+/,2);
        const firstWord = tokens.length>0 ? tokens[0].toLowerCase() : "";
        if(controlEnd.has(firstWord)){
            indentLevel = Math.max(0, indentLevel - 1);
        }
        let finalLine = INDENT.repeat(indentLevel)+codePart;
        if(inlineComment){
            finalLine += " "+inlineComment;
        }
        output.push(finalLine);
        if(controlStart.has(firstWord)){
            indentLevel +=1;
        }
    }
    return output.join("\n");
}
// VSCode格式化提供者
export class RazorDocumentFormatter implements vscode.DocumentFormattingEditProvider{
    provideDocumentFormattingEdits(
        document: vscode.TextDocument,
        options: vscode.FormattingOptions,
        token: vscode.CancellationToken
    ): vscode.ProviderResult<vscode.TextEdit[]>{
        const fullText = document.getText();
        const formatted = formatRazorScript(fullText);
        const fullRange = new vscode.Range(
            document.positionAt(0),
            document.positionAt(fullText.length)
        );
        return [vscode.TextEdit.replace(fullRange, formatted)];
    }
}
