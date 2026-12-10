package ph.farmbook.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Intent;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.ValueCallback;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.WebViewAssetLoader;

public final class FarmbookActivity extends Activity {
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String ENTRY = "https://" + HOST + "/assets/index.html";
    private static final int CHOOSE_LISTING_FILE = 1;
    private static final String[] PHOTO_TYPES = {"image/jpeg", "image/png", "image/webp"};
    private static final String[] VIDEO_TYPES = {"video/mp4", "video/webm"};
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private String[] pickerTypes;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(decor.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        FrameLayout content = new FrameLayout(this);
        content.setBackgroundColor(0xfff8f9f5);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            content.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        content.addView(web, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        setContentView(content);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                        && "/assets/index.html".equals(uri.getPath())) return false;
                if ("https".equals(uri.getScheme()) && request.hasGesture()) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (ActivityNotFoundException ignored) {
                        Toast.makeText(FarmbookActivity.this, "Install a browser to open this source.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (!isAppPage(view.getUrl()) || fileCallback != null
                        || params.getMode() != FileChooserParams.MODE_OPEN) {
                    callback.onReceiveValue(null);
                    return true;
                }
                pickerTypes = acceptsVideo(params.getAcceptTypes()) ? VIDEO_TYPES : PHOTO_TYPES;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(pickerTypes == VIDEO_TYPES ? "video/*" : "image/*")
                        .putExtra(Intent.EXTRA_MIME_TYPES, pickerTypes);
                fileCallback = callback;
                try {
                    startActivityForResult(pick, CHOOSE_LISTING_FILE);
                } catch (ActivityNotFoundException ex) {
                    finishFileChoice(null);
                    Toast.makeText(FarmbookActivity.this, "No file picker is available.", Toast.LENGTH_SHORT).show();
                }
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
        if (state == null || web.restoreState(state) == null) web.loadUrl(ENTRY);
    }

    private static boolean isAppPage(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority())
                && "/assets/index.html".equals(uri.getPath());
    }

    private static boolean acceptsVideo(String[] acceptedTypes) {
        for (String types : acceptedTypes) {
            for (String type : types.split(",")) {
                for (String allowed : VIDEO_TYPES) {
                    if (allowed.equals(type.trim())) return true;
                }
            }
        }
        return false;
    }

    private void finishFileChoice(Uri selected) {
        ValueCallback<Uri[]> callback = fileCallback;
        fileCallback = null;
        pickerTypes = null;
        if (callback != null) callback.onReceiveValue(selected == null ? null : new Uri[]{selected});
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != CHOOSE_LISTING_FILE || fileCallback == null) return;
        Uri selected = data != null ? data.getData() : null;
        if (resultCode == RESULT_OK && selected != null && isAppPage(web.getUrl())
                && ContentResolver.SCHEME_CONTENT.equals(selected.getScheme())
                && (data.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0) {
            try {
                String mime = getContentResolver().getType(selected);
                for (String allowed : pickerTypes) {
                    if (allowed.equals(mime)) {
                        finishFileChoice(selected);
                        return;
                    }
                }
            } catch (SecurityException ignored) {
                // The selected document can become unavailable before the picker returns.
            }
            Toast.makeText(this, pickerTypes == VIDEO_TYPES ? "Choose an MP4 or WebM video."
                    : "Choose a JPEG, PNG or WebP image.", Toast.LENGTH_SHORT).show();
        }
        finishFileChoice(null);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    // Android 26–32 dispatch back here. Newer releases call the registered system callback.
    @Override
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        navigateBack();
    }

    private void navigateBack() {
        web.evaluateJavascript(
                "(() => {const d = document.querySelector('dialog[open]');"
                        + "if (!d) return false; d.close(); return true;})()",
                closed -> {
                    if ("true".equals(closed) || isFinishing() || isDestroyed()) return;
                    if (web.canGoBack()) web.goBack();
                    else finish();
                });
    }

    @Override
    protected void onDestroy() {
        finishFileChoice(null);
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
