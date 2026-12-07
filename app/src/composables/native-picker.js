// Android 系统文件选择器（Native.js 版）
// 架构要点：
// - Android 10+ 分区存储禁止按反解的真实磁盘路径直接读公共 Download 目录，必须全程走 SAF content:// URI 授权流
// - Native.js 调 Java 静态方法需直接调 ClassProxy.method(...)（plus.android.invoke 仅用于实例），且不支持可变参数与 byte[] 出参
// - 拷贝优先用 Android 10+ 内置 android.os.FileUtils.copy(FileDescriptor, FileDescriptor)（精确类型匹配、零可变参数、原生速拷），
//   依次降级为 FileUtils.copy(InputStream, OutputStream) 与纯 SAF 授权流上的 BufferedInputStream 逐字节读写
// - 落地到 HTML5+ 沙盒 _doc/ 目录，再交 plus.io.FileReader 读 base64 进入现有解析管线
const CODE_REQUEST = 1001;
const MAX_COPY_BYTES = 5 * 1024 * 1024;

// Native.js 数字统一取值：Java 基本类型常以包装对象回传，
// Number(包装对象) 得 NaN，必须走 longValue()/intValue() 转换
function jnum(v, def = -1) {
  if (v === null || v === undefined) return def;
  if (typeof v === "number") return v;
  try {
    const n = Number(plus.android.invoke(v, "longValue"));
    if (!Number.isNaN(n)) return n;
  } catch {
    /* 非 Long 包装对象，继续尝试 intValue */
  }
  try {
    const n = Number(plus.android.invoke(v, "intValue"));
    if (!Number.isNaN(n)) return n;
  } catch {
    /* 非 Integer 包装对象，回退字符串解析 */
  }
  const n = Number(String(v));
  return Number.isNaN(n) ? def : n;
}

export function pickFile(acceptType, callback, onError) {
  if (typeof plus === "undefined" || plus.os.name !== "Android") {
    onError && onError("仅 Android App 端支持");
    return;
  }
  const main = plus.android.runtimeMainActivity();
  const Intent = plus.android.importClass("android.content.Intent");
  const intent = new Intent(Intent.ACTION_GET_CONTENT);
  intent.addCategory(Intent.CATEGORY_OPENABLE);
  intent.setType(acceptType || "*/*");
  main.onActivityResult = function (requestCode, resultCode, data) {
    if (requestCode !== CODE_REQUEST) return;
    if (resultCode !== -1 || !data) { onError && onError("未选择文件"); return; } // RESULT_OK = -1
    const uri = data.getData();
    copyToSandbox(main, uri, callback, onError);
  };
  main.startActivityForResult(intent, CODE_REQUEST);
}

// Java 层复制 content:// URI → App 沙盒 _doc/，返回 plus.io 可读路径（跨层只传 String）
function copyToSandbox(main, uri, callback, onError) {
  try {
    const resolver = main.getContentResolver();
    plus.android.importClass(resolver);

    // 先查元数据：_display_name 与 _size。微信/云盘未下载的占位文件 _size 为 0
    let displayName = "";
    let providerSize = -1;
    try {
      const cursor = resolver.query(uri, null, null, null, null);
      if (cursor) {
        plus.android.importClass(cursor);
        if (cursor.moveToFirst()) {
          const nameIdx = cursor.getColumnIndex("_display_name");
          if (nameIdx >= 0) displayName = String(cursor.getString(nameIdx) || "");
          const sizeIdx = cursor.getColumnIndex("_size");
          if (sizeIdx >= 0) {
            const v = cursor.getString(sizeIdx);
            providerSize = v === null ? -1 : Number(v);
          }
        }
        cursor.close();
      }
    } catch { /* 元数据查询失败不阻断，靠复制后校验兜底 */ }

    if (providerSize === 0) {
      onError && onError("这是未下载的占位文件（微信/云盘文件需先点开下载完成），请下载后再选择");
      return;
    }
    if (providerSize > MAX_COPY_BYTES) {
      onError && onError(`文件过大（约 ${Math.round(providerSize / 1024 / 1024)}MB），请确认选择的是教务导出的课表文件（上限 5MB）`);
      return;
    }

    // 目标文件：优先落进 plus.io 已验证可读的 _doc/ 沙盒目录，失败时回退 getExternalFilesDir
    const extMatch = displayName.match(/\.(xlsx|xls|csv|html|htm|xml)$/i);
    const safeExt = extMatch ? extMatch[1].toLowerCase() : "xls";
    const safeFileName = `import-picked.${safeExt}`;
    const File = plus.android.importClass("java.io.File");
    let docDirPath = "";
    try {
      docDirPath = String(plus.io.convertLocalFileSystemURL("_doc/") || "").replace(/^file:\/\//i, "");
    } catch {
      /* _doc/ 转换失败时回退至 getExternalFilesDir */
    }
    let dst;
    let dstUrl;
    if (docDirPath) {
      const docDir = new File(docDirPath);
      if (!plus.android.invoke(docDir, "exists")) plus.android.invoke(docDir, "mkdirs");
      dst = new File(docDir, safeFileName);
      dstUrl = `_doc/${safeFileName}`;
    } else {
      const dir = main.getExternalFilesDir(null);
      dst = new File(dir, safeFileName);
      dstUrl = "file://" + String(plus.android.invoke(dst, "getAbsolutePath"));
    }
    if (plus.android.invoke(dst, "exists")) plus.android.invoke(dst, "delete");

    const FileUtils = plus.android.importClass("android.os.FileUtils");
    const FOS = plus.android.importClass("java.io.FileOutputStream");
    let copied = 0;
    let lastCopyErr = null;

    // Tier 1: FileUtils.copy(FileDescriptor, FileDescriptor)（Android 10+，精确 final 类匹配，原生速拷）
    try {
      const pfd = plus.android.invoke(resolver, "openFileDescriptor", uri, "r");
      if (pfd) {
        let fos = null;
        try {
          const inFd = plus.android.invoke(pfd, "getFileDescriptor");
          fos = new FOS(dst);
          const outFd = plus.android.invoke(fos, "getFD");
          FileUtils.copy(inFd, outFd);
          plus.android.invoke(fos, "flush");
          plus.android.invoke(fos, "close");
          fos = null;
          const len = jnum(plus.android.invoke(dst, "length"), -1);
          if (len > 0) copied = len;
        } finally {
          if (fos) try { plus.android.invoke(fos, "close"); } catch { /* 流关闭兜底忽略 */ }
          try { plus.android.invoke(pfd, "close"); } catch { /* FD 关闭兜底忽略 */ }
        }
      }
    } catch (err) {
      lastCopyErr = err;
    }

    // Tier 2: FileUtils.copy(InputStream, OutputStream)（Android 10+，兼容不支持 FD 的虚拟 Provider）
    if (!(copied > 0)) {
      try {
        const stream = plus.android.invoke(resolver, "openInputStream", uri);
        if (stream) {
          let fos = null;
          try {
            fos = new FOS(dst);
            FileUtils.copy(stream, fos);
            plus.android.invoke(fos, "flush");
            plus.android.invoke(fos, "close");
            fos = null;
            const len = jnum(plus.android.invoke(dst, "length"), -1);
            if (len > 0) copied = len;
          } finally {
            if (fos) try { plus.android.invoke(fos, "close"); } catch { /* 流关闭兜底忽略 */ }
            try { plus.android.invoke(stream, "close"); } catch { /* 输入流关闭兜底忽略 */ }
          }
        }
      } catch (err) {
        lastCopyErr = err;
      }
    }

    // Tier 3: 纯 SAF 授权流上的 BufferedInputStream 无参 read() 逐字节兜底（绝不碰 realPath）
    if (!(copied > 0)) {
      try {
        const rawIn = plus.android.invoke(resolver, "openInputStream", uri);
        if (rawIn) {
          const BIS = plus.android.importClass("java.io.BufferedInputStream");
          const BOS = plus.android.importClass("java.io.BufferedOutputStream");
          let bis = null;
          let bos = null;
          try {
            bis = new BIS(rawIn, 16384);
            bos = new BOS(new FOS(dst), 16384);
            let total = 0;
            for (;;) {
              const b = jnum(plus.android.invoke(bis, "read"), -1);
              if (b < 0) break;
              plus.android.invoke(bos, "write", b);
              total++;
              if (total > MAX_COPY_BYTES) throw new Error("文件超过 5MB 上限");
            }
            plus.android.invoke(bos, "flush");
            plus.android.invoke(bos, "close");
            bos = null;
            const len = jnum(plus.android.invoke(dst, "length"), -1);
            if (len > 0) copied = len;
          } finally {
            if (bos) try { plus.android.invoke(bos, "close"); } catch { /* 流关闭兜底忽略 */ }
            if (bis) try { plus.android.invoke(bis, "close"); } catch { /* 流关闭兜底忽略 */ }
            try { plus.android.invoke(rawIn, "close"); } catch { /* 输入流关闭兜底忽略 */ }
          }
        }
      } catch (err) {
        lastCopyErr = err;
      }
    }

    if (!(copied > 0)) {
      const errDetail = String(lastCopyErr?.message || lastCopyErr || "");
      if (errDetail.includes("5MB")) {
        onError && onError(errDetail);
      } else {
        if (lastCopyErr) console.warn("[native-picker] copy tiers failed:", errDetail.slice(0, 120));
        onError && onError("未能读取所选文件内容（0 字节）——若是微信/云盘文件请先点开下载完成，再回来选择");
      }
      return;
    }
    if (providerSize > 0 && copied !== providerSize) {
      onError && onError(`文件复制不完整（源 ${providerSize} 字节，仅复制 ${copied}），请重试`);
      return;
    }
    callback(JSON.stringify({ path: dstUrl, size: copied, name: displayName || safeFileName }));
  } catch (e) {
    onError && onError("复制文件失败：" + String(e && e.message || e).slice(0, 120));
  }
}

// HTML5+ 官方 FileReader 读沙盒文件 → base64（dataURL 前缀剥离）
export function readLocalFileBase64(fileUrl, callback, onError) {
  plus.io.resolveLocalFileSystemURL(fileUrl, (entry) => {
    entry.file((file) => {
      const reader = new plus.io.FileReader();
      reader.onloadend = (evt) => {
        const url = evt.target.result; // data:...;base64,xxxx
        const idx = String(url).indexOf("base64,");
        if (idx < 0) { onError && onError("读文件结果异常"); return; }
        callback(String(url).slice(idx + 7));
      };
      reader.onerror = (e) => onError && onError("读文件失败：" + String(e.message || e).slice(0, 120));
      reader.readAsDataURL(file);
    }, (e) => onError && onError("打开文件失败：" + String(e.message || e).slice(0, 120)));
  }, (e) => onError && onError("定位文件失败：" + String(e.message || e).slice(0, 120)));
}
