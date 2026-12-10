# 材仓管家

材仓管家是一个仅提供 Windows 桌面端的材料进销存系统，基于 Electron、React、Express 和 SQLite。桌面窗口内提供完整操作界面，不提供独立网页版、局域网访问或公网访问入口。

## 下载成品

前往 [GitHub Releases](https://github.com/loRaiden/caicang-inventory/releases/tag/v1.0.0) 下载 Windows 64 位安装包：

- `caicang-inventory-1.0.0-x64-portable.exe`：便携版，免安装，双击即用。
- `caicang-inventory-1.0.0-x64-setup.exe`：安装版，安装后启动更快。

## 功能

- 材料编码、名称、种类、规格、基础单位、采购包装换算、默认零售价和低库存预警
- 按件录入采购数量和进货总额，自动换算米、根、盒等基础单位成本
- 销售出库、实际成交价、移动加权平均成本、历史成本快照和毛利
- 库存查询、低库存提示、出入库流水、CSV 导出和 SQLite 数据库备份
- 采购与销售事务、库存不足拦截和重复提交保护
- 材料、采购单、销售单和库存流水的修改与删除入口
- 历史单据变更后的库存、移动平均成本、销售成本快照和毛利自动重算
- 删除材料时级联清理关联单据；会导致历史库存不足的修改或删除自动回滚

## 开发环境

需要 Windows、Node.js 24 或更高版本。SQLite 使用 Node.js 内置模块，无需另装数据库。

安装依赖并启动桌面开发版：

```bash
npm install
npm run dev
```

`npm run dev` 会先构建桌面界面和本地服务，再打开 Electron 窗口，不会启动独立网页版。

如果已经完成构建，也可以直接运行：

```bash
npm start
```

## 打包 Windows 便携版

```bash
npm run build:desktop
```

生成文件：`release-desktop-final/材仓管家-1.0.0-x64.exe`。双击即可运行，不需要安装 Node.js 或其他依赖。

- 内部服务仅绑定 `127.0.0.1` 随机端口，供桌面窗口使用。
- 便携版数据保存在 exe 同目录的 `data/warehouse.db`。
- 迁移时请关闭软件并整体复制 `data` 文件夹。
- 桌面版不会自动填充演示数据，首次启动得到空数据库。

## 打包 Windows 安装版（启动更快）

```bash
npm run build:installer
```

生成文件：`release-installer/材仓管家-安装版-1.0.0-x64.exe`。

- 安装时解压一次，后续启动无需像便携版一样重复解压。
- 默认按当前用户安装，并创建桌面和开始菜单快捷方式。
- 安装版数据保存在 `%APPDATA%/caicang-inventory/data/warehouse.db`。
- 卸载时默认保留业务数据；便携版与安装版可以同时使用，但不要同时运行。

## 数据与备份

- 开发版数据库：项目目录下的 `data/warehouse.db`。
- 便携版数据库：exe 同目录下的 `data/warehouse.db`。
- 安装版数据库：`%APPDATA%/caicang-inventory/data/warehouse.db`。
- 同目录的 `warehouse.db-wal`、`warehouse.db-shm` 是 SQLite 运行文件，不要单独复制或删除。
- 点击桌面窗口右上角“下载数据备份”获取完整数据库文件。
- 恢复前先关闭软件，备份当前 `data` 目录，再用备份文件替换 `data/warehouse.db`，最后重新启动。
- 数据库、构建产物和依赖目录均已加入 `.gitignore`，不会被提交到 GitHub。

## 检查命令

```bash
npm test
npm run lint
npm run build
```

## 当前边界

当前版本没有登录与权限验证、自动异地备份、云端同步、撤销／红冲单据和完整审计日志，适合在本机管理单仓库材料。建议制定每日备份方案。
