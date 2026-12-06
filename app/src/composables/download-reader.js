// 扫描 App 沙盒目录（files/）里的课表 xls
// 坑史：Android 10+ 分区存储禁读公共 Download 目录（code 15: targetSdk>=29），
// 只有应用运行路径（沙盒）允许 plus.io 访问。文件到达沙盒的途径：
// ① 微信「用其他应用打开」→ 本 App（待接）② adb push（开发期）③ 系统选择器复制（Native.js 不可靠）
export function listDownloadXls(callback) {
  const log = [];
  const found = [];
  const dirUrl = "_doc/";
  log.push(`尝试 ${dirUrl}（App 沙盒 documents 目录）`);
  plus.io.resolveLocalFileSystemURL(dirUrl, (dirEntry) => {
    log.push(`  ✓ 目录已定位: ${dirEntry.fullPath}`);
    const reader = dirEntry.createReader();
    // 坑：readEntries 的「读到空批次才算完」分页约定在部分真机实现上不回调（挂起），
    // 目录里只有一两个文件，取一批即收，不做循环分页
    reader.readEntries((entries) => {
      log.push(`  readEntries 返回 ${entries.length} 项`);
      for (const e of entries) {
        if (e.isFile && /\.xlsx?$/i.test(e.name)) found.push({ dir: dirUrl, name: e.name });
      }
      callback({ found, log });
    }, (err) => { log.push(`  ✗ readEntries 失败: ${JSON.stringify(err)}`); callback({ found, log }); });
  }, (err) => {
    log.push(`  ✗ resolve 失败: ${JSON.stringify(err)}`);
    callback({ found, log });
  });
}

// entry → base64
export function entryToBase64(entry, callback, onError) {
  entry.file((file) => {
    const reader = new plus.io.FileReader();
    reader.onloadend = (evt) => {
      const url = evt.target.result;
      const idx = String(url).indexOf("base64,");
      if (idx < 0) { onError && onError("读文件结果异常"); return; }
      callback({ b64: String(url).slice(idx + 7), size: file.size, name: file.name });
    };
    reader.onerror = (e) => onError && onError("读文件失败：" + String(e.message || e).slice(0, 120));
    reader.readAsDataURL(file);
  }, (e) => onError && onError("打开文件失败：" + String(e.message || e).slice(0, 120)));
}
