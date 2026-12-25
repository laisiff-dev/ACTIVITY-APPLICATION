// 只在本機開啟（file://）時載入內部資料；放到任何網站上都不會載入。
if (window.location.protocol === 'file:') document.write('<script src="_internal/internal-data.js"><\/script>');
