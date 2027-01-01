# 3275

騎車行程專用的網頁 APP，放在 GitHub Pages，手機開連結就能用。名字是武嶺的海拔 3,275 公尺，台灣公路最高點。

- 每一站的即時溫度、到站時間的預報、海拔
- 時間軸、下一站、一鍵導航、路線地圖
- 立體路線地圖：真實地形，手指可以轉、可以放大，還能讓自己的騎車夥伴沿路騎一遍，看每一段的海拔；天色照真實的太陽位置，雲和雨照天氣預報
- 路線記錄：照 GPS 記下騎過的路、時速、海拔和爬升，可以暫停、繼續，路上拍照、錄影。Android 切去導航時會縮成小視窗繼續記。騎完做成 3D 影片和分享圖，記錄只存在自己的手機
- Android 安裝版（首頁的「Android 版」）：按導航就縮成一顆浮在地圖上的小球，紅圈是記錄中，中間是時速；關掉螢幕也繼續記。它是這個網站的外殼，行程和功能跟著網站自己更新
- 把整趟行程或騎過的路做成 3D 影片：真的空拍圖鋪在立體地形上，路線邊騎邊畫，橫的、直的都可以，也有卡通地圖版；用鏡頭跟自己的立體車合照。影片和照片都在手機上做，不會上傳
- 每種車各有自己的引擎聲，可以發動、催油門；每台都能在原廠管和蠍子管之間切換，外型和聲音一起換。照真車的點火順序和頻率分布即時算出來（V 型雙缸、並列三缸、並列四缸、49 度 V 型雙缸、並列雙缸、單缸），沒有用錄音
- 全國示警（強風、豪雨、道路封閉）
- 車友位置：輸入名字、打開定位，就能在地圖上看到彼此；點頭像可以導航到對方的位置
- 行程管理者可以在 APP 裡用說的新增、修改行程（要先和自己的電腦配對）
- 騎乘儀表：時速、海拔、方向、車身傾角、下一站和車友距離放大顯示；語音播報快到站、爬高、天黑和車友快訊；也可以用說的問下一站、加油站、天氣
- 隊伍快訊：點一下「要加油」「等我一下」「這裡要小心」，全隊的 APP 都會跳出來；需要幫忙時可以馬上打 119、把位置傳出去
- 路況提醒：照行程時間算出哪一段太陽在正前方、側風、天黑、彎道多
- 看山：算出眼前看得到哪些山、海平面以上幾公尺，可以開鏡頭對著真的山看
- 沿路即時影像：離路線近的公路局攝影機，照里程排好
- 騎士護照：到站停下來自動蓋章，集徽章，一頁可以存成圖片分享；章只存在自己的手機
- 沒訊號時仍可看行程
- 騎完的行程自動移到「已完成的行程」
- 騎車夥伴會照天氣、時間和進度提醒你；動物（柴犬、貓咪、兔子、吉娃娃、鬥牛、馬、猴子）、車型（街車、ADV、仿賽、美式、踏板、偉士牌、CB300R、CB350 PRO、NT1100）和車色可以自己選，也有可以轉著看的立體版。整組圖可以切換卡通和寫實；ADV 和 NT1100 還能選有沒有旅行箱

行程內容是加密檔，要有分享連結裡的代碼才看得到。

車友位置要本人打開分享、APP 開在畫面上才會送出（Android 安裝版在記路線時，切出去也會送），隨時可以關，行程結束自動停。名字、位置和快訊在手機上先加密，再由兩個公開的 [ntfy](https://ntfy.sh/) 伺服器（[ntfy.envs.net](https://ntfy.envs.net/)、[ntfy.hostux.net](https://ntfy.hostux.net/)）轉送，保留 12 小時；有行程連結的人才解得開。

管理者說的話也是在手機上先加密，經過同樣的伺服器送到自己的電腦；配對時換好的鑰匙只在那支手機和那台電腦上。語音轉文字由手機瀏覽器內建的服務處理。

鏡頭畫面、動作感應器、速度和傾角只在手機上用，不會上傳。

資料來源：[Open-Meteo](https://open-meteo.com/)（天氣、海拔）、[國家災害防救科技中心](https://alerts.ncdr.nat.gov.tw/)（示警）、[國土測繪中心](https://maps.nlsc.gov.tw/)與 [OpenStreetMap](https://www.openstreetmap.org/copyright)（地圖）、[BRouter](https://brouter.de/)（路線）、交通部公路局[省道攝影機](https://data.gov.tw/)（沿路影像）、[Wikidata](https://www.wikidata.org/)（山的名字和位置）、[Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（立體地形，含 USGS 的 SRTM、GMTED2010 和 NOAA 的 ETOPO1）。3D 影片的空拍圖：[EOxCloudless 2025](https://cloudless.eox.at/)，EOX IT Services GmbH，含修改過的 Copernicus Sentinel 2025 資料（[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)），台灣近看用[國土測繪中心](https://maps.nlsc.gov.tw/)的正射影像；地名和座標取自 [Wikidata](https://www.wikidata.org/)。字型：[Chiron GoRound TC](https://fonts.google.com/specimen/Chiron+GoRound+TC)、[Fredoka](https://fonts.google.com/specimen/Fredoka)，標題字形取自 [Noto Serif TC](https://fonts.google.com/noto/specimen/Noto+Serif+TC)（都是 SIL OFL 1.1）。
