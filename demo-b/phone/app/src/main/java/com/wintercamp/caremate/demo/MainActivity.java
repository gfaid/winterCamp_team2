package com.wintercamp.caremate.demo;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** 데모B를 담아 여는 앱. 화면과 자료는 demo/index.html이고, 여기서는 촬영과 글자 읽기만 한다. */
public class MainActivity extends Activity {
    // 앱 안의 파일을 여는 주소. 인터넷에 있는 주소가 아니다.
    private static final String HOST = "caremate-demo.androidplatform.net";
    private static final String PAGE = "https://" + HOST + "/index.html";
    private static final int PICK_PHOTO = 1;

    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private File photo;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        clearPhotos();
        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Reader(), "CareMatePhone");

        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.parseColor("#34302D"));
        frame.addView(web);
        if (Build.VERSION.SDK_INT >= 30) {
            // 화면이 상태 표시줄, 아래쪽 버튼, 키보드에 가리지 않게 한다.
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        web.loadUrl(PAGE);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // 앱을 닫으면 넣은 내용이 사라지므로, 첫 화면에서는 닫지 않고 뒤로 보내기만 한다.
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        clearPhotos();
        web.destroy();
        super.onDestroy();
    }

    private File photoFolder() {
        return new File(getCacheDir(), "photos");
    }

    /** 약봉투 사진에는 개인정보가 있어 남겨 두지 않는다. */
    private void clearPhotos() {
        File[] files = photoFolder().listFiles();
        if (files != null) for (File file : files) file.delete();
    }

    private class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) return null;
            try {
                if ("/index.html".equals(url.getPath())) {
                    return new WebResourceResponse("text/html", "utf-8", getAssets().open("index.html"));
                }
            } catch (IOException e) {
                // 아래에서 없다고 답한다.
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // 메모리가 모자라 화면이 멈추면 앱을 끄지 않고 처음부터 다시 연다.
            Toast.makeText(MainActivity.this, "화면이 멈춰서 다시 열어요", Toast.LENGTH_LONG).show();
            recreate();
            return true;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (HOST.equals(request.getUrl().getHost())) return false;
            // 전화와 길찾기는 휴대폰의 다른 앱으로 연다.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
            } catch (ActivityNotFoundException e) {
                Toast.makeText(MainActivity.this, "열 수 있는 앱이 없어요", Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
            callback.invoke(origin, false, false); // 이 앱은 위치를 쓰지 않는다.
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (chooser != null) chooser.onReceiveValue(null);
            chooser = callback;
            clearPhotos();
            photo = null;
            Intent intent;
            if (params.isCaptureEnabled()) {
                photoFolder().mkdirs();
                photo = new File(photoFolder(), System.currentTimeMillis() + ".jpg");
                Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".photos", photo);
                intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, uri);
                intent.setClipData(ClipData.newRawUri("", uri));
                intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else {
                intent = params.createIntent();
            }
            try {
                startActivityForResult(intent, PICK_PHOTO);
            } catch (ActivityNotFoundException e) {
                chooser = null;
                callback.onReceiveValue(null);
                Toast.makeText(MainActivity.this, "카메라를 열 수 없어요", Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_PHOTO || chooser == null) return;
        Uri[] uris = null;
        if (result == RESULT_OK) {
            uris = photo != null
                    ? new Uri[] {FileProvider.getUriForFile(this, getPackageName() + ".photos", photo)}
                    : WebChromeClient.FileChooserParams.parseResult(result, data);
        }
        chooser.onReceiveValue(uris);
        chooser = null;
    }

    /** 화면이 window.CareMatePhone으로 부른다. (src/features/records/scan/readText.web.ts) */
    private class Reader {
        @JavascriptInterface
        public void readText(String id, String base64) {
            File file = new File(photoFolder(), "read.jpg");
            try {
                photoFolder().mkdirs();
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                InputImage image = InputImage.fromFilePath(MainActivity.this, Uri.fromFile(file));
                TextRecognizer reader =
                        TextRecognition.getClient(new KoreanTextRecognizerOptions.Builder().build());
                reader.process(image)
                        .addOnSuccessListener(text -> answer(id, toLines(text)))
                        .addOnFailureListener(e -> answer(id, null))
                        .addOnCompleteListener(done -> {
                            clearPhotos(); // 찍은 사진과 옮겨 적은 사진을 바로 지운다.
                            reader.close();
                        });
            } catch (IOException | RuntimeException e) {
                clearPhotos();
                answer(id, null);
            }
        }
    }

    /** 읽지 못했으면 lines가 null */
    private void answer(String id, JSONArray lines) {
        runOnUiThread(() -> web.evaluateJavascript(
                "window.careMateRead(" + JSONObject.quote(id) + "," + lines + ")", null));
    }

    private static JSONArray toLines(Text text) {
        JSONArray lines = new JSONArray();
        try {
            for (Text.TextBlock block : text.getTextBlocks()) {
                for (Text.Line line : block.getLines()) {
                    Rect box = line.getBoundingBox();
                    if (box == null) continue;
                    lines.put(new JSONObject()
                            .put("text", line.getText())
                            .put("score", line.getConfidence())
                            .put("frame", new JSONObject()
                                    .put("x", box.left).put("y", box.top)
                                    .put("width", box.width()).put("height", box.height())));
                }
            }
        } catch (JSONException e) {
            return null;
        }
        return lines;
    }
}
