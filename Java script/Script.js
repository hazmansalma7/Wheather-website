let data = {};
let todayIndex = 7;
let placeName = "";
let currentHourIndex = 0;

function getWeather(lat, lon, name) {
  placeName = name;


  document.getElementById("location").innerHTML = "Loading...";
  document.getElementById("date").innerHTML = "";

  let myHttp = new XMLHttpRequest();

  myHttp.open("GET", "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&daily=temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,wind_speed_10m_max&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,cloud_cover,precipitation_probability,uv_index,wind_speed_80m,wind_speed_10m,wind_speed_120m,wind_speed_180m&current=is_day,rain,precipitation,temperature_2m&timezone=auto&past_days=7");

  myHttp.send();

  myHttp.addEventListener("readystatechange", function () {
    if (myHttp.readyState == 4) {
      if (myHttp.status == 200) {
        data = JSON.parse(myHttp.response);
        displayData();
      } else {
        showError("Could not load the weather data.");
      }
    }
  });
}


function showError(message) {
  document.getElementById("location").innerHTML = "Error";
  document.getElementById("date").innerHTML = message;
}

function getMyLocation() {
  if (!navigator.geolocation) {
    showError("Location isn't supported. Search for a city above.");
    return;
  }

 navigator.geolocation.getCurrentPosition(
     function (position) {
       getPlaceName(position.coords.latitude, position.coords.longitude);
     },
     function () {
       showError("Location access denied. Search for a city above.");
     },
     { timeout: 8000 }
   );
}

function getPlaceName(lat, lon) {
  let geoHttp = new XMLHttpRequest();

  geoHttp.open("GET", "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + lat + "&longitude=" + lon + "&localityLanguage=en");
  geoHttp.send();

  geoHttp.addEventListener("readystatechange", function () {
    if (geoHttp.readyState == 4) {
      let name = "Your location";

      if (geoHttp.status == 200) {
        let geo = JSON.parse(geoHttp.response);
        name = geo.city || geo.locality || name;
      }

      getWeather(lat, lon, name);
    }
  });
}

document.getElementById("search").addEventListener("submit", function (event) {
  event.preventDefault();

  let query = document.getElementById("city").value.trim();
  if (query == "") {
    return;
  }


  let searchHttp = new XMLHttpRequest();

  searchHttp.open("GET", "https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(query) + "&count=1&language=en&format=json");
  searchHttp.send();

  searchHttp.addEventListener("readystatechange", function () {
    if (searchHttp.readyState == 4) {
      if (searchHttp.status == 200) {
        let geo = JSON.parse(searchHttp.response);

        if (geo.results == undefined) {
          showError("City not found. Try another name.");
          return;
        }

        let place = geo.results[0];
        getWeather(place.latitude, place.longitude, place.name + ", " + place.country);
        document.getElementById("city").value = "";
      } else {
        showError("Search failed. Check your connection.");
      }
    }
  });
});


let dayCards = document.getElementsByClassName("day-card");
for (let i = 0; i < dayCards.length; i++) {
  dayCards[i].addEventListener("click", function () {
    selectDay(i);
  });
}


getMyLocation();

function displayData() {
  let currentTime = data.current.time;

  for (let i = 0; i < data.daily.time.length; i++) {
    if (data.daily.time[i] == currentTime.slice(0, 10)) {
      todayIndex = i;
    }
  }

  let hourIndex = 0;
  let hourKey = currentTime.slice(0, 13) + ":00";
  for (let i = 0; i < data.hourly.time.length; i++) {
    if (data.hourly.time[i] == hourKey) {
      hourIndex = i;
    }
  }
  displayHeader();
  displayCurrent(hourIndex);
  displayForecast();
  currentHourIndex = hourIndex;
  markSelected(0);
}


function displayHeader() {
  document.getElementById("location").innerHTML = placeName;
  document.getElementById("date").innerHTML = formatDate(data.current.time) + " · " + data.current.time.slice(11, 16);
}


function displayCurrent(hourIndex) {
  let current = data.current;
  let hourly = data.hourly;
  let isDay = current.is_day == 1;

  let condition = getCondition(hourly.cloud_cover[hourIndex], current.precipitation, current.temperature_2m, isDay);

  document.getElementById("ThisDayIcon").innerHTML = iconSvg(condition.emoji);
  document.getElementById("ThisDayTemp").innerHTML = Math.round(current.temperature_2m) + "°C";
  document.getElementById("ThisDayDescription").innerHTML = condition.label;
  document.getElementById("ThisDayFeelsLike").innerHTML = "Feels like " + Math.round(hourly.apparent_temperature[hourIndex]) + "°C";

  document.getElementById("humidity").innerHTML = Math.round(hourly.relative_humidity_2m[hourIndex]) + "%";
  document.getElementById("rain-chance").innerHTML = Math.round(hourly.precipitation_probability[hourIndex]) + "%";
  document.getElementById("wind-speed").innerHTML = Math.round(hourly.wind_speed_10m[hourIndex]) + " km/h";
  document.getElementById("uv-degree").innerHTML = uvLabel(hourly.uv_index[hourIndex]);

  setBackground(isDay, current.temperature_2m, condition.type);
}


function displayForecast() {
  let cards = document.getElementsByClassName("day-card");

  for (let i = 0; i < cards.length; i++) {
    let index = todayIndex + i;
    let date = data.daily.time[index];

    if (date == undefined) {
      continue;
    }

    let stats = dayStats(date);

    let condition = getCondition(stats.cloud, stats.rain, data.daily.temperature_2m_max[index], true);

    if (i >= 2) {
      cards[i].getElementsByClassName("day-name")[0].innerHTML = dayName(date);
    }

    cards[i].getElementsByClassName("day-icon")[0].innerHTML = iconSvg(condition.emoji);
    cards[i].getElementsByClassName("day-max")[0].innerHTML = "Max: " + Math.round(data.daily.temperature_2m_max[index]) + "°C";
    cards[i].getElementsByClassName("day-min")[0].innerHTML = "Min: " + Math.round(data.daily.temperature_2m_min[index]) + "°C";
    cards[i].getElementsByClassName("day-desc")[0].innerHTML = condition.label;
  }
}


function getCondition(cloud, rain, temp, isDay) {
  if (rain > 0) {
    if (temp <= 0) return { label: "Snow", emoji: "🌨️", type: "rainy" };
    if (rain < 0.5) return { label: "Light rain", emoji: "🌦️", type: "rainy" };
    if (rain < 4) return { label: "Rain", emoji: "🌧️", type: "rainy" };
    return { label: "Heavy rain", emoji: "⛈️", type: "rainy" };
  }

  if (cloud < 20) {
    if (isDay) return { label: "Sunny", emoji: "☀️", type: "" };
    return { label: "Clear night", emoji: "🌙", type: "" };
  }
  if (cloud < 50) return { label: "Partly cloudy", emoji: isDay ? "⛅" : "☁️", type: "" };
  if (cloud < 80) return { label: "Mostly cloudy", emoji: "🌥️", type: "cloudy" };
  return { label: "Overcast", emoji: "☁️", type: "cloudy" };
}


function dayStats(date) {

  let cloudSum = 0;
  let cloudCount = 0;
  let maxRain = 0;
  let maxProbability = 0;
  let humiditySum = 0;
  let humidityCount = 0;

  for (let i = 0; i < data.hourly.time.length; i++) {
    let time = data.hourly.time[i];

    if (time.slice(0, 10) == date) {
      let hour = Number(time.slice(11, 13));

      if (hour >= 6 && hour <= 18) {
        cloudSum += data.hourly.cloud_cover[i];
        cloudCount++;
      }
      if (data.hourly.precipitation[i] > maxRain) {
        maxRain = data.hourly.precipitation[i];
      }
      if (data.hourly.precipitation_probability[i] > maxProbability) {
        maxProbability = data.hourly.precipitation_probability[i];
      }
      humiditySum += data.hourly.relative_humidity_2m[i];
      humidityCount++;
    }
  }

  let cloud = 0;
  if (cloudCount > 0) {
    cloud = cloudSum / cloudCount;
  }

  return {
    cloud: cloud,
    rain: maxRain,
    probability: maxProbability,
    humidity: humidityCount > 0 ? humiditySum / humidityCount : 0
  };
}


function temperatureClass(t) {
  if (t <= 0) return "freezing";
  if (t <= 8) return "cold";
  if (t <= 15) return "cool";
  if (t <= 22) return "mild";
  if (t <= 29) return "warm";
  return "hot";
}


function uvLabel(uv) {
  let level = "Extreme";
  if (uv < 3) level = "Low";
  else if (uv < 6) level = "Moderate";
  else if (uv < 8) level = "High";
  else if (uv < 11) level = "Very high";

  return uv.toFixed(1) + " · " + level;
}


function iconSvg(emoji) {
  return '<svg viewBox="0 0 100 100"><text x="50" y="52" font-size="80" text-anchor="middle" dominant-baseline="central">' + emoji + '</text></svg>';
}


function makeDate(text) {
  let parts = text.slice(0, 10).split("-");
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

function formatDate(text) {
  return makeDate(text).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function dayName(text) {
  return makeDate(text).toLocaleDateString("en-GB", { weekday: "short" });
}


function setBackground(isDay, temp, type) {
  let body = document.body;
  body.classList.remove("day", "night", "freezing", "cold", "cool", "mild", "warm", "hot", "cloudy", "rainy");
  body.classList.add(isDay ? "day" : "night");
  body.classList.add(temperatureClass(temp));
  if (type != "") {
    body.classList.add(type);
  }
}

function markSelected(i) {
  let cards = document.getElementsByClassName("day-card");
  for (let c = 0; c < cards.length; c++) {
    cards[c].classList.remove("selected");
  }
  cards[i].classList.add("selected");
}

function selectDay(i) {
  if (data.daily == undefined) {
    return;
  }

  markSelected(i);

  if (i == 0) {
    displayHeader();
    displayCurrent(currentHourIndex);
  } else {
    displayDay(todayIndex + i);
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function displayDay(index) {
  let daily = data.daily;
  let date = daily.time[index];
  let stats = dayStats(date);
  let condition = getCondition(stats.cloud, stats.rain, daily.temperature_2m_max[index], true);

  document.getElementById("location").innerHTML = placeName;
  document.getElementById("date").innerHTML = formatDate(date);
  document.getElementById("ThisDayIcon").innerHTML = iconSvg(condition.emoji);
  document.getElementById("ThisDayTemp").innerHTML = Math.round(daily.temperature_2m_max[index]) + "°C";
  document.getElementById("ThisDayDescription").innerHTML = condition.label;
  document.getElementById("ThisDayFeelsLike").innerHTML = "Feels like " + Math.round(daily.apparent_temperature_max[index]) + "°C";

  document.getElementById("humidity").innerHTML = Math.round(stats.humidity) + "%";
  document.getElementById("rain-chance").innerHTML = Math.round(stats.probability) + "%";
  document.getElementById("wind-speed").innerHTML = Math.round(daily.wind_speed_10m_max[index]) + " km/h";
  document.getElementById("uv-degree").innerHTML = uvLabel(daily.uv_index_max[index]);

  setBackground(true, daily.temperature_2m_max[index], condition.type);
}