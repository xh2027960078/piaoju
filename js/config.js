/* 部署配置：Supabase 项目信息。留空则统计功能自动关闭，其余功能不受影响。 */

/* 注意：管理页会从这个文件里读取 version 来校验 APK，
   所以 version 与 apkUrl 必须写成「字面量字符串」，不要换成变量或模板字符串。 */
window.APP_CONFIG = {
  supabaseUrl: 'https://pihrlxposrvbifachezg.supabase.co',
  // Settings → API Keys 里的 Publishable key（可公开，权限由数据库 RLS 控制，只能写不能读）
  supabaseAnonKey: 'sb_publishable_9TEZlkyYmC9oNCJT6nZ3Ww_rNcoQ3sD',
  // 应用版本，用于后台统计版本分布（保持字面量）
  version: '1.9.5',
  // versionCode：管理页会从这里读取并自动填表，避免和后台记录不一致
  versionCode: 144,
  // 应用内更新：优先读管理后台发布的版本记录（Supabase），读不到再退回 GitHub 上的 version.json
  releaseApi: 'https://pihrlxposrvbifachezg.supabase.co/rest/v1/releases?select=*&order=version_code.desc,created_at.desc&limit=1',
  updateUrl: 'https://xh2027960078.github.io/piaoju/app/version.json',
  // 是否在「设置 → 隐私」里显示统计开关；false = 隐藏（固定开启）
  showPrivacyToggle: false,
  // 安卓安装包固定地址（发布记录读不到时的兜底）
  // 命名规则与管理页一致：piaoju-<版本名>-<versionCode>.apk，注意与本文件 version 同步
  apkUrl: 'https://pihrlxposrvbifachezg.supabase.co/storage/v1/object/public/app/piaoju-1.9.5-144.apk',
  // 去弯曲模型（docscanner.onnx，28MB）的下载地址
  modelUrl: 'https://pihrlxposrvbifachezg.supabase.co/storage/v1/object/public/app/docscanner.onnx',
};