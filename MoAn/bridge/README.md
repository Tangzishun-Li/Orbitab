# 可选的本机 SSH 助手

扩展默认只读取收藏夹。只有在「双向同步 → 远程备份」里手动操作，才会启动助手。使用 WebDAV 可以跳过整个安装过程。

Windows 客户端需要 Python 3.10 或更新版本和系统 OpenSSH。服务端需要 Python 3、可写的私有主目录和支持硬链接的文件系统。建议使用专用的非管理员 SSH 账号。助手只接受墨案扩展的消息，使用已经验证过的主机密钥，拒绝自动信任新主机。无须新开端口或部署常驻 HTTP 服务。

1. 在资源管理器打开 `%LOCALAPPDATA%` 并新建 `MoAn` 文件夹。将此目录内的 `ssh.example.json` 另存为 `%LOCALAPPDATA%\MoAn\ssh.json`，填写自己的主机、账号、端口、私钥文件路径和已验证的 known_hosts 文件路径。配置文件放在仓库以外，不要把密钥正文放进去。
2. `directory` 是 SSH 用户家目录下的专用子文件夹名。预先建好并设为仅本人可读写（700），或者在首次确认上传时由助手创建。不存在时列目录会失败。
3. 在项目根目录运行 `python -B bridge/install.py install --browser edge`。Chrome 用户将最后一个参数换成 `chrome`。只向当前用户的 `NativeMessagingHosts\app.moan.bookmarks` 注册本助手。不会在后台常驻。
4. 可用 `python -B bridge/install.py check` 测试列目录。它只输出文件数量。扩展中选择「本机 SSH 助手」，手动创建加密备份或查看列表。首次连接需在浏览器授权。
5. 停用时运行 `python -B bridge/install.py unregister --browser edge`。不会删除本机配置或远端文件。更新助手时可重新执行安装命令。

远端只会保存每次单独确认的加密文件。文件名带时间和随机后缀，已有文件不会被覆盖。取回时先验证完整性、解密、预览。补入只作用于墨案本地库，浏览器收藏夹始终不参与远程恢复。请妥善保管口令，没有找回通道。

公开发布时只分发示例和脚本。若商店分配了不同的扩展 ID，需同时更新 `host.py` 中唯一允许的来源，再重新注册。不要将来源改为通配符。
