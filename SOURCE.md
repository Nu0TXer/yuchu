# 《聿初》网页源码

这是[聿初](https://nu0txer.github.io/yuchu/)当前单页的完整网页源码和独立的校园模型。解压后可在本目录运行以下命令。构建只需要 Python 3.10 或更新版本及其标准库，无需联网、安装依赖或登录 GitHub。

```sh
python src/build.py
```

在浏览器打开生成的 `dist/index.html` 即可漫游。修改文件后重新执行构建命令，页面中的源码下载包也会一并更新。

- 在 `src/template.html` 编辑界面，在 `src/control.js` 编辑操作逻辑。
- 在 `views.json` 调整镜头。构建脚本会重新生成 `src/scenes.js`，不用手改生成文件。
- `src/foot.js` 与 `src/footing.js` 处理步行和碰撞，`src/outskirts.js` 生成街区远景，`src/renderer.js` 与 `src/webgl.js` 负责绘制。
- `yuhuai.glb` 是单独的模型素材。替换模型时请保持构建脚本要求的网格与顶点格式。

程序按 [GPL-3.0-only](LICENSE) 发布，原创模型及画面按 [CC BY-NC-SA 4.0](LICENSES/CC-BY-NC-SA-4.0.txt) 提供。再分发前请阅读[许可与署名](LICENSING.md)。
