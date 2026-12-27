//! The JNI functions of `expo.modules.tinyasr.NativeEngine`.
//!
//! Handles are pointers to boxed objects. The Kotlin side uses each one on a single thread and
//! frees it once. Errors and panics reach it as `RuntimeException`.

use std::panic::{AssertUnwindSafe, catch_unwind};
use std::path::Path;

use jni::JNIEnv;
use jni::objects::{JClass, JFloatArray, JObject, JObjectArray, JString};
use jni::sys::{jboolean, jfloat, jint, jlong, jobjectArray, jstring};

use crate::cpu;
use crate::engine::{FileJob, Live, Model, Update};

type Res<T> = Result<T, String>;

/// Runs `body`; an error or a panic becomes a Java exception and `none` is returned.
fn guard<'l, T>(env: &mut JNIEnv<'l>, none: T, body: impl FnOnce(&mut JNIEnv<'l>) -> Res<T>) -> T {
    let e = match catch_unwind(AssertUnwindSafe(|| body(env))) {
        Ok(Ok(v)) => return v,
        Ok(Err(e)) => e,
        Err(p) => {
            let why = p.downcast_ref::<&str>().map(|s| s.to_string()).or_else(|| p.downcast_ref::<String>().cloned());
            format!("the engine failed: {}", why.unwrap_or_default())
        }
    };
    if !env.exception_check().unwrap_or(false) {
        let _ = env.throw_new("java/lang/RuntimeException", e);
    }
    none
}

fn err(e: jni::errors::Error) -> String {
    e.to_string()
}

fn string(env: &mut JNIEnv, s: &JString) -> Res<String> {
    Ok(env.get_string(s).map_err(err)?.into())
}

fn boxed<T>(v: T) -> jlong {
    Box::into_raw(Box::new(v)) as jlong
}

/// SAFETY: `h` is 0 or came from `boxed::<T>` and was not freed, and no other thread uses it now.
unsafe fn at<'a, T>(h: jlong) -> Res<&'a mut T> {
    unsafe { (h as *mut T).as_mut() }.ok_or_else(|| "used after it was closed".to_string())
}

/// SAFETY: as for `at`; `h` is not used again.
unsafe fn free<T>(h: jlong) {
    if h != 0 {
        drop(unsafe { Box::from_raw(h as *mut T) });
    }
}

fn samples(env: &mut JNIEnv, pcm: &JFloatArray, n: jint) -> Res<Vec<f32>> {
    let mut v = vec![0.0; usize::try_from(n).map_err(|_| "negative length")?];
    env.get_float_array_region(pcm, 0, &mut v).map_err(err)?;
    Ok(v)
}

/// `[append, replace or null, partial or null]`
fn update(env: &mut JNIEnv, u: Update) -> Res<jobjectArray> {
    let a: JObjectArray = env.new_object_array(3, "java/lang/String", JObject::null()).map_err(err)?;
    for (i, s) in [Some(u.append), u.replace, u.partial].into_iter().enumerate() {
        if let Some(s) = s {
            let s = env.new_string(s).map_err(err)?;
            env.set_object_array_element(&a, i as i32, s).map_err(err)?;
        }
    }
    Ok(a.into_raw())
}

/// Pins the calling thread to the fast cores and returns the number of threads to load models with.
#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_prepareThread(mut env: JNIEnv, _: JClass) -> jint {
    guard(&mut env, 1, |_| Ok(cpu::pin_to_big_cores() as jint))
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_isSlowDevice(mut env: JNIEnv, _: JClass) -> jboolean {
    guard(&mut env, 0, |_| Ok(cpu::is_slow() as jboolean))
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_loadModel(mut env: JNIEnv, _: JClass, asr: JString, vad: JString, para: JString, threads: jint) -> jlong {
    guard(&mut env, 0, |env| {
        let (asr, vad, para) = (string(env, &asr)?, string(env, &vad)?, string(env, &para)?);
        Model::load(Path::new(&asr), Path::new(&vad), Some(Path::new(&para)), threads.max(1) as usize).map(boxed)
    })
}

/// The model's languages, comma-separated.
#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_modelLanguages(mut env: JNIEnv, _: JClass, model: jlong) -> jstring {
    guard(&mut env, std::ptr::null_mut(), |env| {
        let langs = unsafe { at::<Model>(model) }?.langs().join(",");
        Ok(env.new_string(langs).map_err(err)?.into_raw())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_freeModel(mut env: JNIEnv, _: JClass, model: jlong) {
    guard(&mut env, (), |_| {
        let _: () = unsafe { free::<Model>(model) };
        Ok(())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_liveNew(mut env: JNIEnv, _: JClass, model: jlong, lang: JString, sample_rate: jint, low_cpu: jboolean) -> jlong {
    guard(&mut env, 0, |env| {
        let lang = string(env, &lang)?;
        Live::new(unsafe { at::<Model>(model) }?, &lang, sample_rate.max(0) as u32, low_cpu != 0).map(boxed)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_livePush(mut env: JNIEnv, _: JClass, live: jlong, pcm: JFloatArray, n: jint) -> jobjectArray {
    guard(&mut env, std::ptr::null_mut(), |env| {
        let pcm = samples(env, &pcm, n)?;
        let u = unsafe { at::<Live>(live) }?.push(&pcm);
        update(env, u)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_liveFinish(mut env: JNIEnv, _: JClass, live: jlong) -> jobjectArray {
    guard(&mut env, std::ptr::null_mut(), |env| {
        let u = unsafe { at::<Live>(live) }?.finish();
        update(env, u)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_liveFree(mut env: JNIEnv, _: JClass, live: jlong) {
    guard(&mut env, (), |_| {
        let _: () = unsafe { free::<Live>(live) };
        Ok(())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_fileNew(mut env: JNIEnv, _: JClass, model: jlong, lang: JString, sample_rate: jint) -> jlong {
    guard(&mut env, 0, |env| {
        let lang = string(env, &lang)?;
        FileJob::new(unsafe { at::<Model>(model) }?, &lang, sample_rate.max(0) as u32).map(boxed)
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_filePush(mut env: JNIEnv, _: JClass, file: jlong, pcm: JFloatArray, n: jint) {
    guard(&mut env, (), |env| {
        let pcm = samples(env, &pcm, n)?;
        unsafe { at::<FileJob>(file) }?.push(&pcm);
        Ok(())
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_fileFinish(mut env: JNIEnv, _: JClass, file: jlong) {
    guard(&mut env, (), |_| {
        unsafe { at::<FileJob>(file) }?.finish();
        Ok(())
    })
}

/// The next piece of text, or null when more audio is needed (after `fileFinish`: at the end).
#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_fileNext(mut env: JNIEnv, _: JClass, file: jlong) -> jstring {
    guard(&mut env, std::ptr::null_mut(), |env| match unsafe { at::<FileJob>(file) }?.next_piece() {
        Some(s) => Ok(env.new_string(s).map_err(err)?.into_raw()),
        None => Ok(std::ptr::null_mut()),
    })
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_filePosition(mut env: JNIEnv, _: JClass, file: jlong) -> jfloat {
    guard(&mut env, 0.0, |_| Ok(unsafe { at::<FileJob>(file) }?.position()))
}

#[unsafe(no_mangle)]
pub extern "system" fn Java_expo_modules_tinyasr_NativeEngine_fileFree(mut env: JNIEnv, _: JClass, file: jlong) {
    guard(&mut env, (), |_| {
        let _: () = unsafe { free::<FileJob>(file) };
        Ok(())
    })
}
