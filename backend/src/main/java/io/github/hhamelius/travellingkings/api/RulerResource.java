package io.github.hhamelius.travellingkings.api;

import io.github.hhamelius.travellingkings.model.Charter;
import io.github.hhamelius.travellingkings.model.Dynasty;
import io.github.hhamelius.travellingkings.model.Itinerary;
import io.github.hhamelius.travellingkings.model.Ruler;
import io.github.hhamelius.travellingkings.problem.ResourceNotFoundException;
import io.github.hhamelius.travellingkings.repository.CharterRepository;
import io.github.hhamelius.travellingkings.repository.PlaceRepository;
import io.github.hhamelius.travellingkings.repository.RulerRepository;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.time.LocalDate;
import java.util.List;

@Path("/")
@Produces(MediaType.APPLICATION_JSON)
public class RulerResource {

    private final RulerRepository rulerRepository;
    private final CharterRepository charterRepository;
    private final PlaceRepository placeRepository;

    public RulerResource(RulerRepository rulerRepository, CharterRepository charterRepository,
            PlaceRepository placeRepository) {
        this.rulerRepository = rulerRepository;
        this.charterRepository = charterRepository;
        this.placeRepository = placeRepository;
    }

    @GET
    @Path("dynasties")
    public List<Dynasty> listDynasties() {
        return rulerRepository.listDynasties();
    }

    @GET
    @Path("rulers")
    public List<Ruler> listRulers() {
        return rulerRepository.listRulers();
    }

    @GET
    @Path("rulers/{rulerId}")
    public Ruler getRuler(@PathParam("rulerId") String rulerId) {
        return findRuler(rulerId);
    }

    @GET
    @Path("rulers/{rulerId}/itinerary")
    public Itinerary getItinerary(@PathParam("rulerId") String rulerId, @QueryParam("from") String from,
            @QueryParam("to") String to) {
        LocalDate fromDate = QueryParameters.date("from", from);
        LocalDate toDate = QueryParameters.date("to", to);
        QueryParameters.period(fromDate, toDate);
        Ruler ruler = findRuler(rulerId);
        List<Charter> stops = charterRepository.listItinerary(ruler.id(), fromDate, toDate);
        return new Itinerary(ruler, stops, placeRepository.findPlaces(PlaceIds.of(stops)));
    }

    private Ruler findRuler(String rulerId) {
        return rulerRepository.findRuler(rulerId)
                .orElseThrow(() -> new ResourceNotFoundException("No ruler with id " + rulerId));
    }
}
