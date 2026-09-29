function isTauriRuntime(): boolean {
  return '__TAURI_INTERNALS__' in window
}

export async function setAppFullscreen(fullscreen: boolean): Promise<void> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().setFullscreen(fullscreen)
    return
  }

  if (fullscreen && document.fullscreenElement === null) {
    await document.documentElement.requestFullscreen()
  } else if (!fullscreen && document.fullscreenElement !== null) {
    await document.exitFullscreen()
  }
}

export async function closeApp(): Promise<void> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().close()
    return
  }

  window.close()
}
